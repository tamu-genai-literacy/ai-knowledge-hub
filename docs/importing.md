# Importing from the original Supabase hub

The first version of the hub stored resources in Supabase. To re-import them:

1. In the Supabase dashboard, open **SQL Editor** and run [`export_resources.sql`](export_resources.sql).
   It reads only published resources (`status = 'verified'` and `visibility = true`) and their AI summary
   and difficulty. It selects no user data.
2. Click **Download CSV** and save the file outside the repository, or in it (`*.csv` is git-ignored).
3. Run:

   ```bash
   node scripts/import-supabase-csv.mjs path/to/export.csv --replace
   npm run validate
   ```

`--replace` deletes the existing `data/resources/*.json` first; leave it out to add to them.
The script skips test entries, placeholder links, search-result links and personal SharePoint or OneDrive files,
and lists everything it skipped. Fields that came from the old AI pipeline are listed in `ai_generated`.
