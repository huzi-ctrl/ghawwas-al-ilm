-- Rejects 20 saved answers that the checker accepted before their questions were made clearer
-- (28 to 31 December 2026, an owner's decision; the list is in CHANGELOG.md). It writes what the review
-- page's Reject button writes. An answer reviewed since, or a database without these rows, is left
-- as it is. Apply with: npm run db:migrate
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'Narrated hadith, but is not famous for collecting, grading or teaching it, which is what this question asks for.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'scholars-muhaddithun' AND status = 'ai_accepted' AND id IN (3022, 1943, 540);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'Famous as a jurist, not for collecting, grading or teaching hadith.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'scholars-muhaddithun' AND status = 'ai_accepted' AND id IN (823);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'Did not live or teach in Persia, Khurasan or Central Asia.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'scholars-persia-central-asia' AND status = 'ai_accepted' AND id IN (1044);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'His family came from the region, but he lived and taught in Iraq.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'scholars-persia-central-asia' AND status = 'ai_accepted' AND id IN (1632);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'Lived and taught in Baghdad, not in Persia, Khurasan or Central Asia.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'scholars-persia-central-asia' AND status = 'ai_accepted' AND id IN (1950);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'A great scholar, but not known for science, medicine, philosophy or travel.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'history-scientists' AND status = 'ai_accepted' AND id IN (960, 1695, 3631);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'Known for founding the Qarawiyyin mosque in Fez, not for science, medicine, philosophy or travel.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'history-scientists' AND status = 'ai_accepted' AND id IN (3704);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'Not counted among the Prophet''s servants (khadim), which is what this question asks for.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'sahabah-served-the-prophet' AND status = 'ai_accepted' AND id IN (941, 942, 1200, 1373, 2033);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'A modern book. This question asks for books written before 1800.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'scholars-classic-books' AND status = 'ai_accepted' AND id IN (1172);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'A type of book that several scholars wrote, not the title of one book.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'scholars-classic-books' AND status = 'ai_accepted' AND id IN (358);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'A modern book. This question asks for books written before 1800.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'books-spirituality' AND status = 'ai_accepted' AND id IN (772);
UPDATE archive_answers SET status = 'reviewer_rejected', reason = 'From Zimbabwe, not born or living in the Indian subcontinent.', reason_ar = NULL, reason_ur = NULL, flagged = 0,
  reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), reviewed_by = 'owner', reviewer_note = 'No longer fits the clearer question'
  WHERE question_id = 'scholars-subcontinent' AND status = 'ai_accepted' AND id IN (1620);
