# SMH to Header Editor

Converts [Simple Modify Headers - Extended](https://github.com/warren-bank/crx-simple-modify-headers) rules, including the monthly Imagus `SMH_RULES` list, into an import file for [Header Editor](https://github.com/FirefoxBar/HeaderEditor).

## What it does

- Reads the monthly Imagus zip directly, with no need to extract it.
- Converts the `SMH_RULES` list and merges it with your existing Header Editor rules. Your own rules and on/off choices are kept.
- Fixes rules that SMH - Extended never matched, because it reads `?` and `;` as regex.
- Works offline and uploads nothing.

The Windows launcher also:

- finds the newest zip in your Downloads folder and your previous merged file, and tells you if the newest list is already merged
- extracts the Imagus sieve and the uBO filters into their own subfolders, ready to import
- moves the used files to the Recycle Bin afterwards, if you leave that box ticked

## Why this exists

With SMH - Extended turned on, verification codes from sites like cvs.com did not arrive, even though no rule was for those sites. After switching to Header Editor with the same rules, signing in with a code works again.

The code of SMH - Extended 6.6.0 has a leak. A page or script can send a specially tagged request (`x-simple-modify-headers-*`, or an `SMH;` value) to change its own headers. SMH adds that change to its active rules for **every site**, and it stays until the rules are reloaded. In a test running SMH's own code, one tagged request made the next request to cvs.com go out with another site's `Origin` and `Referer`. It was not traced whether this exact bug blocked the codes.

SMH - Extended was last updated in April 2026. Header Editor is actively maintained, and in testing it left the headers alone on a site with no matching rule.

## Use it in the browser

1. Download this repository and open `SMH_to_HeaderEditor.html`. It works offline and uploads nothing.
2. Box 1: the monthly `Imagus_*.zip`, a `SMH_RULES_*.conf`, or your own SMH config.
3. Box 2 (optional): your Header Editor export or your own SMH config, to merge with.
4. Save the file. In Header Editor use Export and Import > Import, then Save.
5. Turn SMH off, so the two do not both edit the same requests.

## Windows launcher

Needs [Node.js](https://nodejs.org) 21.2 or newer. Keep all program files together in one folder, anywhere you like.

1. Download the new `Imagus_*.zip`. There is no need to extract it.
2. Double-click `Merge_to_HeaderEditor.bat`. The window fills in the newest list from your Downloads folder and the previous file from its own folder.
3. Click **Create import file**, then import the `HeaderEditor_MERGED_*.json` it shows you.
4. The other files in the zip are extracted for you: import the sieve from the `Imagus Sieve` subfolder into Imagus, and the filters from the `UBO Filters` subfolder into uBlock Origin.

If your browser saves somewhere else, use Browse once and the window remembers that folder. On the first run it uses a `SimpleModifyHeader*.conf` from its own folder as the previous file, if there is one.

**Cleanup:** after a successful merge, the used list goes to the Recycle Bin. So do the older lists, `SimpleModifyHeader*.conf`, `HeaderEditor_*.json` and `HE_*.json` files in the program's own folder, and older sieve and filter files in the two subfolders. Only the new files stay. Untick the box to keep everything.

## Good to know

- The new list wins where both files have the same rule. Rules only in the previous file are kept, and so are names, groups and on/off choices.
- Rules removed from a newer list stay until you delete them.
- Plain-text addresses are matched as plain text, with `;` as "or" and `*` as a wildcard. SMH - Extended reads them as regex, so addresses containing `?` or `;` often never matched there.
- "Modify" rules also add the header when it is missing. SMH only changed an existing one.
- Rules use Header Editor's Web Request mode, because many Imagus rules match a marker such as `#fb_header`.
- Tested with Header Editor 5.7.0 on Firefox.

## Changes

**2026-12-30**

- First version: converts and merges SMH rules for Header Editor.
- The launcher is now a window that fills in both files by itself.
- Used files are moved to the Recycle Bin after a successful merge.
- The Imagus sieve and uBO filters are extracted from the zip.

If you downloaded an earlier copy, get the whole package again, because the program files depend on each other.

## License

MIT
