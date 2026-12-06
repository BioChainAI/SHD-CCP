#!/usr/bin/env python3
"""Check that every link on the homepage and in prompts/ resolves.

    python3 scripts/check_links.py            # local paths and in-page anchors, plus GitHub over the network
    python3 scripts/check_links.py --offline  # local paths and in-page anchors only

Links checked:
  * relative paths: the file (or a folder's index.html) exists in this checkout;
  * #fragments on the homepage: an element with that id exists;
  * https://github.com/BioChainAI/...: GitHub answers 200 (main must already hold the file);
  * https://biochainai.github.io/<Repo>/...: for the sites that publish their whole repository root
    (see ROOT_PUBLISHED), the source file exists on that repository's main branch; other sites are
    requested directly.

Links added on a branch to files that only that branch adds (such as prompts/) resolve once the
branch is merged into main.
"""
import argparse
import html.parser
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_FILES = ["index.html", *sorted(str(p.relative_to(ROOT)) for p in (ROOT / "prompts").glob("*.md"))]
ORG = "BioChainAI"
# Pages sites that upload the repository root unchanged (their static.yml uploads path '.').
ROOT_PUBLISHED = {"BioChain-AI", "Ebayednoob", "Owl-Academy", "SHD-CCP"}
# Inline links [text](href) and autolinks <https://...>.
MARKDOWN_LINK = re.compile(r"\]\(([^)\s]+)\)|<(https?://[^>\s]+)>")


class HrefParser(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs, self.ids = [], set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        if tag == "a" and attrs.get("href"):
            self.hrefs.append(attrs["href"])


def http_status(url):
    request = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "link-check"})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status
    except urllib.error.HTTPError as error:
        return error.code


def github_source_url(pages_url):
    """Map a biochainai.github.io URL to the source file on main, for root-published sites."""
    parts = urllib.parse.urlsplit(pages_url).path.split("/", 2)
    repo = next((name for name in ROOT_PUBLISHED if name.lower() == parts[1].lower()), None)
    if repo is None:
        return None
    path = urllib.parse.unquote(parts[2] if len(parts) > 2 else "")
    if not path or path.endswith("/"):
        path += "index.html"
    return f"https://github.com/{ORG}/{repo}/blob/main/{urllib.parse.quote(path)}"


def check_local(source, href):
    path = urllib.parse.unquote(urllib.parse.urlsplit(href).path)
    target = (source.parent / path).resolve()
    if target.is_dir():
        target = target / "index.html"
    return target.is_file()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--offline", action="store_true", help="skip network checks")
    parser.add_argument("files", nargs="*", default=DEFAULT_FILES)
    args = parser.parse_args()

    failures, unverified, checked, cache = [], [], 0, {}
    for name in args.files:
        source = ROOT / name
        text = source.read_text(encoding="utf-8")
        if source.suffix == ".md":
            hrefs, ids = [inline or auto for inline, auto in MARKDOWN_LINK.findall(text)], None
        else:
            page = HrefParser()
            page.feed(text)
            hrefs, ids = page.hrefs, page.ids
        for href in dict.fromkeys(hrefs):
            scheme = urllib.parse.urlsplit(href).scheme
            if href.startswith("#"):
                ok = ids is None or href[1:] in ids
            elif not scheme:
                ok = check_local(source, href)
            elif args.offline:
                continue
            else:
                host = urllib.parse.urlsplit(href).netloc.lower()
                if host == "github.com" and href.lower().startswith(f"https://github.com/{ORG.lower()}/"):
                    url = href.split("#", 1)[0]
                elif host == "biochainai.github.io":
                    url = github_source_url(href) or href
                else:
                    continue
                if url not in cache:
                    try:
                        cache[url] = http_status(url)
                    except OSError as error:
                        cache[url] = error
                if isinstance(cache[url], OSError):
                    # A blocked or offline network is not evidence that the link is broken.
                    unverified.append(f"{name}: {href}  [{url}: {cache[url]}]")
                    continue
                ok = cache[url] == 200
                if not ok:
                    href = f"{href}  [{url} -> {cache[url]}]"
            checked += 1
            if not ok:
                failures.append(f"{name}: {href}")

    for failure in failures:
        print("BROKEN", failure)
    for link in unverified:
        print("UNVERIFIED (host unreachable)", link)
    print(f"{checked} links checked, {len(failures)} broken, {len(unverified)} unverified")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
