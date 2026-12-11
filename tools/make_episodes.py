"""從節目 RSS 產生 episodes.js：每一集的 Firstory 收聽連結。
用法：python -I make_episodes.py feed.xml 試算表整理版.csv episodes.js
"""
import sys, re, csv, xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime as P
sys.stdout.reconfigure(encoding="utf-8")
feed, csv_path, out = sys.argv[1:4]
IT = "{http://www.itunes.com/dtds/podcast-1.0.dtd}"
items = ET.parse(feed).getroot().findall("./channel/item")

# 現在這一季從「EP1 Why it's my life so bad」開始；更早的 2021 年節目不算
rows = sorted((P(i.findtext("pubDate")), i) for i in items)
start = [d for d, i in rows if "my life so bad" in (i.findtext("title") or "")][0]

# 試算表裡沒有集數的列（特集、特別篇）用集名對
sheet = list(csv.reader(open(csv_path, encoding="utf-8-sig")))
specials = {r[1].strip(): r[0] for r in sheet[1:] if r and not r[0].startswith("EP") and r[1].strip()}
norm = lambda s: re.sub(r"\s|[|｜]", "", s)

links = {}
for d, i in rows:
    if d < start:
        continue
    title = (i.findtext("title") or "").strip()
    link = (i.findtext("link") or "").strip()
    if not link.startswith("https://"):
        continue
    m = re.match(r"EP\s*(\d+)", title)
    if m:
        links.setdefault(f"EP{int(m.group(1))}", link)
        continue
    for st, key in specials.items():
        if norm(st) == norm(title):
            links[key] = link

need = [r[0] for r in sheet[1:] if r and r[0]]
missing = [k for k in need if k not in links]
with open(out, "w", encoding="utf-8", newline="\n") as f:
    f.write("// 每一集在 Firstory 的收聽頁（從節目 RSS 產生，不用手動改）\n")
    f.write("window.EPISODE_LINKS = {\n")
    for k in need:
        if k in links:
            f.write(f'  "{k}": "{links[k]}",\n')
    f.write("};\n")
print("links", len(links), "| sheet rows without link:", missing)
