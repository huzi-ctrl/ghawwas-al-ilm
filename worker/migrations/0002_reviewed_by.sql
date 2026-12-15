-- Who made each review decision: the reviewer's Cloudflare Access address, or the name they
-- gave on the review page. Apply with: npm run db:migrate
ALTER TABLE archive_answers ADD COLUMN reviewed_by TEXT;
