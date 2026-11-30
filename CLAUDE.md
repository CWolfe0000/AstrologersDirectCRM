# House style

- The product's name is written "DateByFate", with three capitals, everywhere a person can read it. Lowercase `datebyfate` is only for folder names, web addresses and code identifiers.

- Headings, buttons and labels: capitalize the first letter of every word (Title Case). The owner's words: "everything should be in title case". Only running text (sentences and paragraphs) is written in sentence case. This is a standing rule for everything built for the owner: every website, app, screen, document, report, email, export and text file, and any heading written in a chat reply. It applies to page headings, section and card headings, table and column headings, legends, browser-tab titles, the text of every button, button-styled link, tab and menu item, and every form label, dropdown option, status chip, tag and chart or legend label.
- Write headings and button text in Title Case in the source text itself. Never rely on a stylesheet to do it: the same strings end up in exports, emails and plain-text output where no stylesheet applies. In `datebyfate/` the stylesheet also capitalizes `h1`–`h4`, `legend` and the `heading` class, but that is a backstop, not the rule.
- Before handing over anything with headings or buttons, check them: none may contain a word that starts with a lowercase letter. In `datebyfate/` the browser walk-through (`tests/e2e/smoke.mjs`) checks this on every page it visits and fails if it finds one.
- All running text (every paragraph, on the open page and inside cards and panels) is set justified, with hyphenation on so the word spacing stays even. Headings, labels, chips and one-line captions are not justified. Every paragraph runs the full width of the section or box it sits in, on the open page as well as inside cards: text never stops part-way across because of a width cap (no `max-w-*` on paragraphs).

# Astrology readings (DateByFate)

Editorial standard set by the owner, an experienced astrologer, after reviewing readings on their own chart:

- Never read a placement alone. A planet by sign or house is weighed by the aspects it actually makes in that chart, and by whether it rules the chart or the Sun sign. Do not assert a difficulty (a wound, a trust problem) from a placement by itself.
- No stereotypes and no loaded labels about the person ("dangerous", "alarming", "intimidating"). Write from inside their experience, in tendencies, without absolutes or invented biography.
- Product and content decisions are the owner's. Do not leave material out, or restrict how it is framed, on your own judgment: raise it and ask.
