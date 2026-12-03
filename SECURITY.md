# Security

Please report vulnerabilities privately through
[GitHub security advisories](https://github.com/choubari/emoji-ascii/security/advisories/new),
not public issues. You will get a reply within a week.

The library fetches emoji artwork from jsDelivr by default and renders it as
text. Output is HTML-escaped by `toHtml`; if you build HTML from `art.cells`
yourself, escape the characters too.
