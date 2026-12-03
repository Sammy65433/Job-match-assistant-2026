//! Pure scoring core for the Job Match Assistant.
//!
//! JavaScript owns the skill vocabulary and group/alias building. This module
//! only performs the CPU-heavy "scan every listing for every known skill
//! phrase" loop. Keeping the split there means there is still exactly one skill
//! vocabulary and one source of truth for aliases (`backend/src/skills.js`).
//!
//! The exported function intentionally returns per-listing scores by position.
//! The Node wrapper merges them back onto the original job objects, so listing
//! fields never need to be serialized across the boundary.

use std::collections::HashSet;

use aho_corasick::AhoCorasick;
use napi_derive::napi;

#[napi(object)]
pub struct SkillGroup {
  pub key: String,
  pub patterns: Vec<String>,
}

#[napi(object)]
pub struct JobInput {
  pub title: Option<String>,
  pub description: Option<String>,
}

#[napi(object)]
pub struct JobScore {
  pub match_score: Option<f64>,
  pub matched_skills: Vec<String>,
  pub missing_skills: Vec<String>,
}

/// Mirrors `cleanSkill` in `backend/src/skills.js`: trim, lowercase, and
/// collapse runs of whitespace to a single space.
fn clean_skill(value: &str) -> String {
  let trimmed = value.trim();
  let mut out = String::with_capacity(trimmed.len());
  let mut pending_space = false;

  for ch in trimmed.chars() {
    if ch.is_whitespace() {
      pending_space = true;
      continue;
    }

    if pending_space && !out.is_empty() {
      out.push(' ');
    }

    pending_space = false;

    for lower in ch.to_lowercase() {
      out.push(lower);
    }
  }

  out
}

/// True when a match is not glued to an ASCII letter or digit on either side.
/// This is the same boundary rule as
/// `(?<![a-z0-9])phrase(?![a-z0-9])` in the JavaScript implementation.
fn boundary_ok(bytes: &[u8], start: usize, end: usize) -> bool {
  let before_ok = start == 0 || !bytes[start - 1].is_ascii_alphanumeric();
  let after_ok = end >= bytes.len() || !bytes[end].is_ascii_alphanumeric();
  before_ok && after_ok
}

/// Reference implementation used by the unit tests. Production scoring builds
/// one Aho-Corasick matcher and finds every pattern in a single pass per
/// listing, which is much cheaper than searching once per pattern.
#[cfg(test)]
fn contains_phrase(text: &str, phrase: &str) -> bool {
  if phrase.is_empty() {
    return false;
  }

  let bytes = text.as_bytes();
  let mut search_from = 0usize;

  while let Some(found) = text[search_from..].find(phrase) {
    let start = search_from + found;
    let end = start + phrase.len();

    if boundary_ok(bytes, start, end) {
      return true;
    }

    // Skip past the first character of this occurrence so an embedded hit does
    // not hide a valid later occurrence (for example "javascript java").
    let step = match text[start..].chars().next() {
      Some(ch) => ch.len_utf8(),
      None => break,
    };
    search_from = start + step;
  }

  false
}

fn score_one(
  text: &str,
  groups: &[(String, Vec<String>)],
  matcher: &AhoCorasick,
  pattern_groups: &[usize],
  have: &HashSet<String>,
  min_detected: usize,
) -> JobScore {
  let bytes = text.as_bytes();
  let mut hits = vec![false; groups.len()];

  for found in matcher.find_overlapping_iter(text) {
    if !boundary_ok(bytes, found.start(), found.end()) {
      continue;
    }

    if let Some(group_index) = pattern_groups.get(found.pattern().as_usize()) {
      hits[*group_index] = true;
    }
  }

  let mut matched = Vec::new();
  let mut missing = Vec::new();
  let mut detected = 0usize;

  for (index, (key, _)) in groups.iter().enumerate() {
    if !hits[index] {
      continue;
    }

    detected += 1;

    if have.contains(key) {
      matched.push(key.clone());
    } else {
      missing.push(key.clone());
    }
  }

  // Same rule as listingScore.js: too little detected text means "not rated"
  // rather than a misleading low score.
  if detected < min_detected {
    return JobScore {
      match_score: None,
      matched_skills: Vec::new(),
      missing_skills: Vec::new(),
    };
  }

  let raw = (matched.len() as f64 / detected as f64) * 100.0;
  let score = (raw.round() / 10.0).max(1.0);

  JobScore {
    match_score: Some(score),
    matched_skills: matched,
    missing_skills: missing,
  }
}

/// Score listings against already-built skill groups.
///
/// `groups` is ordered exactly like `buildSkillGroups()` output, so the
/// `matchedSkills` / `missingSkills` order stays identical to the JS path.
#[napi]
pub fn score_jobs(
  groups: Vec<SkillGroup>,
  have: Vec<String>,
  jobs: Vec<JobInput>,
  min_detected: u32,
) -> Vec<JobScore> {
  let prepared: Vec<(String, Vec<String>)> = groups
    .into_iter()
    .map(|group| {
      let patterns = group
        .patterns
        .into_iter()
        .map(|pattern| clean_skill(&pattern))
        .filter(|pattern| !pattern.is_empty())
        .collect();
      (group.key, patterns)
    })
    .collect();

  let have: HashSet<String> = have.into_iter().collect();
  let min_detected = min_detected as usize;

  // One automaton for every pattern, built once per scoring call rather than
  // once per listing. `find_overlapping_iter` still lets us apply the same
  // word-boundary rule to every occurrence, including overlapping ones.
  let mut all_patterns: Vec<&str> = Vec::new();
  let mut pattern_groups: Vec<usize> = Vec::new();

  for (index, (_, patterns)) in prepared.iter().enumerate() {
    for pattern in patterns {
      all_patterns.push(pattern.as_str());
      pattern_groups.push(index);
    }
  }

  let matcher =
    AhoCorasick::new(&all_patterns).expect("skill patterns should build a matcher");

  jobs
    .into_iter()
    .map(|job| {
      let title = job.title.unwrap_or_default();
      let description = job.description.unwrap_or_default();
      let text = clean_skill(&format!("{title} {description}"));
      score_one(
        &text,
        &prepared,
        &matcher,
        &pattern_groups,
        &have,
        min_detected,
      )
    })
    .collect()
}

#[cfg(test)]
mod tests {
  use super::*;

  fn matcher_for(groups: &[(String, Vec<String>)]) -> (AhoCorasick, Vec<usize>) {
    let mut all_patterns: Vec<&str> = Vec::new();
    let mut pattern_groups: Vec<usize> = Vec::new();

    for (index, (_, patterns)) in groups.iter().enumerate() {
      for pattern in patterns {
        all_patterns.push(pattern.as_str());
        pattern_groups.push(index);
      }
    }

    (
      AhoCorasick::new(&all_patterns).expect("test patterns should build a matcher"),
      pattern_groups,
    )
  }

  #[test]
  fn java_does_not_match_inside_javascript() {
    assert!(!contains_phrase("javascript", "java"));
    assert!(contains_phrase("java developer", "java"));
    assert!(contains_phrase("javascript java", "java"));
  }

  #[test]
  fn sql_does_not_match_inside_mysql() {
    assert!(!contains_phrase("mysql", "sql"));
    assert!(contains_phrase("sql server", "sql"));
  }

  #[test]
  fn symbol_phrases_match_literally() {
    assert!(contains_phrase("c++ and c#", "c++"));
    assert!(contains_phrase("c++ and c#", "c#"));
    assert!(contains_phrase("experience with .net", ".net"));
    assert!(contains_phrase("node.js and react", "node.js"));
    assert!(!contains_phrase("c++", "c#"));
  }

  #[test]
  fn cleaning_matches_the_javascript_contract() {
    assert_eq!(clean_skill("  React\t\n ENGINEER "), "react engineer");
    assert_eq!(clean_skill(""), "");
    assert_eq!(clean_skill("node.js   sql"), "node.js sql");
  }

  #[test]
  fn too_few_detected_groups_is_not_rated() {
    let groups = vec![
      ("react".to_string(), vec!["react".to_string()]),
      ("sql".to_string(), vec!["sql".to_string()]),
    ];
    let (matcher, pattern_groups) = matcher_for(&groups);
    let have = HashSet::from(["react".to_string()]);
    let score = score_one(
      "react sql",
      &groups,
      &matcher,
      &pattern_groups,
      &have,
      3,
    );

    assert!(score.match_score.is_none());
    assert!(score.matched_skills.is_empty());
    assert!(score.missing_skills.is_empty());
  }

  #[test]
  fn score_rounds_like_javascript() {
    let groups = vec![
      ("a".to_string(), vec!["a".to_string()]),
      ("b".to_string(), vec!["b".to_string()]),
      ("c".to_string(), vec!["c".to_string()]),
    ];
    let (matcher, pattern_groups) = matcher_for(&groups);
    let have = HashSet::from(["a".to_string(), "b".to_string()]);
    let score = score_one(
      "a b c",
      &groups,
      &matcher,
      &pattern_groups,
      &have,
      3,
    );

    assert_eq!(score.match_score, Some(6.7));
    assert_eq!(score.matched_skills, vec!["a", "b"]);
    assert_eq!(score.missing_skills, vec!["c"]);
  }

  #[test]
  fn empty_groups_stay_not_rated() {
    let groups: Vec<(String, Vec<String>)> = Vec::new();
    let (matcher, pattern_groups) = matcher_for(&groups);
    let score = score_one(
      "anything at all",
      &groups,
      &matcher,
      &pattern_groups,
      &HashSet::new(),
      3,
    );

    assert!(score.match_score.is_none());
  }
}
