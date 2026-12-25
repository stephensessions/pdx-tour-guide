"""Loads the approved copy into the app: python3 scripts/import-copy.py <folder with batch-*.md>   (needs pyyaml)

Entries with no source go in too (Stephen, 2026-12-24), and are counted at the end. Gaps marked [NEED: ...] never reach the app.
The copy's own notes are private, so keep its folder outside this public repo.
"""
import json, re, sys
from pathlib import Path
import yaml

COPY, ROOT = Path(sys.argv[1]), Path(__file__).parent.parent
PLACES, OUT = ROOT / 'src/content/places', ROOT / 'src/data/copy'
OUT.mkdir(exist_ok=True)
batch = lambda n: (COPY / f'batch-{n:02}.md').read_text()
URL = re.compile(r'https?://[^\s;"\'<>`\]]+')
# Publications the notes name without a link. Shown as plain text, never as a made-up address.
NAMED = {'Portland Monthly': 'pdxmonthly', 'American Heritage': 'americanheritage', 'Oregon Encyclopedia': 'oregonencyclopedia', 'Willamette Week': 'wweek', 'KOIN': 'koin', 'Portland Tribune': 'portlandtribune',
         'Travel Portland': 'travelportland', 'OPB': 'opb.org', 'Wikipedia': 'wikipedia', "Fodor's": 'fodors', 'AFAR': 'afar.com', 'Travel Oregon': 'traveloregon', 'Oregon History Project': 'oregonhistoryproject', 'KATU': 'katu',
         'Smithsonian': 'si.edu', 'National Park Service': 'nps.gov', 'Travel Salem': 'travelsalem', "Frommer's": 'frommers', 'Travel + Leisure': 'travelandleisure', 'McMenamins': 'mcmenamins', 'TriMet': 'trimet', 'Oregon State Archives': 'sos.oregon',
         'Mt. Hood Museum': 'mthoodmuseum', 'Explore Washington Park': 'explorewashingtonpark', 'National Weather Service': 'weather.gov', 'Lonely Planet': 'lonelyplanet', 'US Forest Service': 'fs.usda', 'City Water Bureau': 'portland.gov/water', 'Axios': 'axios', 'Regional Arts and Culture Council': 'racc.org', 'Willamette Valley Visitors Association': 'willamettevalley.org'}
# Notes that point to an earlier batch or to the first version of the app, instead of a page.
EARLIER = {
    'Pioneer Courthouse Square': ['https://www.portland.gov/parks/pioneer-courthouse-square', 'https://en.wikipedia.org/wiki/Pioneer_Courthouse_Square'],
    'Portlandia': ['https://www.oregonhistoryproject.org/articles/historical-records/the-portland-building/'],
    'Mill Ends Park': ['https://www.opb.org/article/2026/03/17/portland-mill-ends-park-50th-anniversary-second-smallest/', 'https://oregonencyclopedia.org/articles/mill_ends_park/', 'https://www.portland.gov/parks/mill-ends-park'],
    'Salmon Street Springs': ['https://www.portland.gov/parks/governor-tom-mccall-waterfront-park', 'https://www.cnu.org/what-we-do/build-great-places/harbor-drive-removal'],
    'Skidmore Fountain': ['https://www.portland.gov/parks/ankeny-plaza'],
    'Waterfront and Saturday Market': ['https://www.portland.gov/parks/ankeny-plaza', 'https://traveloregon.com/things-to-do/oregon-attractions/shopping/portland-saturday-market/'],
    'Japanese American Historical Plaza': ['https://www.portland.gov/parks/governor-tom-mccall-waterfront-park', 'Japanese American Museum of Oregon'],
}

def links(text):
    text = text.replace('arts council map', 'Regional Arts and Culture Council')
    out = []
    for u in URL.findall(text):
        u = u.rstrip('.,*')
        while u.endswith(')') and u.count('(') < u.count(')'): u = u[:-1]
        if u not in out: out.append(u)
    return out + [n for n, host in NAMED.items() if n in text and not any(host in u for u in out)]

def clean(v):
    """A field without its gaps, or None. A gap that says "confirm" hides the field, because the words beside it are unsure."""
    if v is None: return None
    if isinstance(v, list): return [x for x in map(clean, v) if x] or None
    v = re.sub(r'\*([^*\n]+)\*', r'\1', str(v).strip())
    if '[NEED' not in v: return v
    if re.search(r'\[NEED: *(confirm|rules differ)', v): return None
    v = re.sub(r'^\[NEED[^\]]*\]\.?\s*', '', v)
    v = re.sub(r'\s*\[NEED[^\]]*\]\s*$', '', v)
    return v if v and v[-1] in '.!?' and '[NEED' not in v else None

# These pages show plain text, so single stars (italics) come off. Trips keep their bold.
paras = lambda t: [re.sub(r'(?<!\*)\*([^*\n]+)\*(?!\*)', r'\1', ' '.join(p.split('\n'))) for p in re.split(r'\n\s*\n', t.strip())]
def official(v): return v if isinstance(v, dict) and '[NEED' not in str(v) else None

# --- places and the neighborhoods written in the same format ---
existing = {p.stem: yaml.safe_load(p.read_text().split('---')[1]) for p in PLACES.glob('*.md')}
places, hoods = {}, []
NO_PIN = {'heron-pointe-wetlands'}  # the pin sits on private homes. In lists only, until it's moved to the path
PARTS = {15: 'north', 16: 'northeast', 17: 'southeast', 18: 'south', 19: 'southwest', 20: 'northwest'}
for f in sorted(COPY.glob('batch-*.md')):
    n = int(f.stem[6:])
    if not n: continue
    s = f.read_text()
    for m in re.finditer(r'```yaml\n---\n(.*?)\n---\n(.*?)\n```', s, re.S):
        slug = re.findall(r'^#+ .*?([a-z0-9-]+)\.md', s[:m.start()], re.M)[-1]
        d, body = yaml.safe_load(m[1]), m[2].strip()
        assert '[NEED' not in body, slug
        if slug == 'belmont': body = body.replace("Closer to the river there's Avalon", "There's also Avalon")  # the map says otherwise; waiting for Stephen
        d['sources'] = d.get('sources') or []
        d['checked'] = None if '[NEED' in str(d.get('checked')) else str(d['checked'])
        at = d['at'] if isinstance(d['at'], list) and slug not in NO_PIN else None
        if 'in_a_sentence' in d:
            hoods.append(dict(name=d['name'], sentence=d['in_a_sentence'], at=at, text=paras(body), start=clean(d['start_here']), look=clean(d['look_for']) or [], goodFor=clean(d['good_for']), places=d['linked_places'], official=official(d['official']), sources=d['sources'], checked=d['checked']))
            continue
        says = re.findall(r'^Part of the city: `(\w+)`', s[:m.start()], re.M)
        e = dict(name=d['name'], summary=d['summary'], order=d.get('order') or 100 + n, at=at, area=d['area'], region=d.get('region'), part=None if d.get('region') else PARTS.get(n) or ({'citywide': None}.get(says[-1], says[-1]) if says else None),
                 entry=d['entry'], setting=d['setting'], tip=clean(d.get('tip')), official=official(d['official']), when=clean(d.get('when')), time_needed=clean(d.get('time_needed')), best_time=clean(d.get('best_time')),
                 getting_there=clean(d.get('getting_there')), access=clean(d.get('access')), dogs=clean(d.get('dogs')), good_for=clean(d.get('good_for')), look_for=clean(d.get('look_for')), nearby=d.get('nearby'), sources=d['sources'] or None, checked=d['checked'] if d['sources'] else None)
        places[slug] = ({k: v for k, v in e.items() if v is not None}, body)
kept = sorted(set(existing) - set(places))  # in the app, but not in this folder
for p in PLACES.glob('*.md'):
    if p.stem not in kept: p.unlink()
for slug, (d, body) in places.items():
    if 'nearby' in d: d['nearby'] = [x for x in d['nearby'] if x in places or x in kept]
    (PLACES / f'{slug}.md').write_text('---\n' + yaml.safe_dump(d, sort_keys=False, allow_unicode=True, width=10000, default_flow_style=None) + f'---\n{body}\n')

# --- neighborhood guides, batches 4 and 5 ---
WALKS = {'Downtown': 'classic-portland', 'Waterfront and Saturday Market': 'classic-portland', 'Old Town Chinatown': 'history', 'Pearl District': 'old-town-to-pearl'}
guides = []
for n in (4, 5):
    for sec in re.split(r'^## (?=\d+\. )', batch(n), flags=re.M)[1:]:
        d, body = yaml.safe_load(re.search(r'```yaml\n(.*?)```', sec, re.S)[1]), re.search(r'```text\n(.*?)```', sec, re.S)[1]
        assert '[NEED' not in body
        notes = sec.split('**Sources**')[1] if '**Sources**' in sec else sec.rsplit('```', 1)[1]
        guides.append(dict(name=d['name'], sentence=d['in_a_sentence'], at=d['at'], text=paras(body), start=clean(d['start_here']), look=clean(d['look_for']) or [], goodFor=clean(d['good_for']), places=d['linked_places'], walk=WALKS.get(d['name']), sources=EARLIER.get(d['name'], []) + links(notes), checked=str(d['checked'])))
hoods = guides + hoods
for h in hoods: h['places'] = [p for p in h['places'] if p in places or p in kept]

# --- area introductions, batch 7 ---
intros = {}
for m in re.finditer(r'^##+ .*?\(`([\w-]+)`\)\n\n```text\n(.*?)```\n(.*?)(?=^#|\Z)', batch(7), re.M | re.S):
    trip = re.search(r'\*\*(?:Getting there|Distance and time):\*\* (.*)', m[3])[1]
    intros[m[1]] = dict(text=paras(m[2]), trip=clean(trip), sources=links(m[3]))

for slug, a in intros.items():  # the newest introductions rest on their region's own entries
    if not a['sources']: a['sources'] = list(dict.fromkeys(u for d, _ in places.values() if d.get('region') == slug for u in d.get('sources', [])))[:6]

# --- trips, batch 6 ---
trips = []
for m in re.finditer(r'^## \d+\. .*?```yaml\n(.*?)```\s*```text\n(.*?)```', batch(6), re.M | re.S):
    d = yaml.safe_load(m[1]); d['checked'] = str(d['checked']); d['text'] = paras(m[2]); trips.append(d)
    assert '[NEED' not in str(d), d['slug']

# --- walks, batch 8 ---
field = lambda name, t: (re.search(rf'^- \*\*{name}:\*\* ?(.*)', t, re.M) or [None, None])[1]
close = lambda a, b: abs(a[0] - b[0]) < 0.0006 and abs(a[1] - b[1]) < 0.0005
walks = []
for w in re.split(r'^# Walk \d+\. ', batch(8), flags=re.M)[1:]:
    head, *stops = re.split(r'^## Stop \d+: ', re.split(r'^# ', w, flags=re.M)[0], flags=re.M)
    out = dict(slug=field('Slug', head).strip('`'), title=head.split('\n')[0].strip(), summary=field('Summary', head), time=field('Time', head), hills=field('Hills', head), ground=field('Ground', head), before=clean(field('Before you go', head)),
               start=re.sub(r' *\[NEED.*?\]', '', field('Start', head)), end=re.sub(r' *\[NEED.*?\]', '', field('End', head)), rest=clean(re.sub(r' *\[NEED: confirm\]', '', field('Restrooms, water and seats', head) or '') or None), goodFor=clean(field('Good for', head)), checked='2026-12-23', stops=[])
    for s in stops:
        story = s.split('\n', 1)[1].split('\n- **')[0].strip()
        at, src = json.loads(re.search(r'\*\*Coordinates:\*\* (\[.*?\])', s)[1]), field('Sources', s) or ''
        assert '[NEED' not in story
        found = EARLIER.get(s.split('\n')[0].strip(), []) + links(src)
        for slug, (d, _) in places.items() if not found else ():  # a stop at a listed place shares that place's sources
            if d.get('at') and close(at, d['at']): found += [u for u in d.get('sources', []) if u not in found]
        look = field('Look for', s)
        nxt = re.sub(r' *\[NEED.*?\]', '', field('Next', s) or '') or None
        out['stops'].append(dict(name=s.split('\n')[0].strip(), at=at, story=paras(story), look=None if '[NEED for "Look for"' in s else clean(look), next=nxt, where=clean(field('Where', s)), sources=found))
    walks.append(out)

# --- trivia and tips, batch 9 ---
trivia, tips, airport = [], [], []
t9 = batch(9)
for m in re.finditer(r'^\*\*\d+\. ([^\n]*?)\*\*\n\n((?:- [^\n]*\n)+)\n(.*?)\n\n\*Linked place:\* `(.*?)` · \*Source:\* ([^\n]*)', t9, re.M | re.S):
    options = [o[2:].replace(' **(correct)**', '') for o in m[2].strip().split('\n')]
    trivia.append(dict(q=m[1], options=options, answer=next(i for i, o in enumerate(m[2].strip().split('\n')) if '(correct)' in o), why=m[3].replace('*', ''), about=m[4], source=re.sub(r' *\[NEED.*?\]', '', m[5]).strip()))
def tipset(text): return [dict(heading=m[1], text=paras(m[2]), sources=links(m[3])) for m in re.finditer(r'^\*\*\d+\. ([^\n]*?)\*\*\n\n(.*?)\n\n\*Source:\* ([^\n]*)', text, re.M | re.S)]
city, air = re.split(r'^# Tips for PDX airport.*$', t9.split('# Tips for Portland (15)')[1], flags=re.M)
tips, airport = tipset(city), tipset(air.split('# Notes for Stephen')[0])
# Four airport tips had gaps. Checked on 2026-12-24, on the pages named here.
CHECKED = {
    'Use either security checkpoint': dict(sources=['https://www.flypdx.com/stories/5-things-to-know-about-whats-new-at-pdx']),
    'Start at the welcome center': dict(sources=['https://traveloregon.com/plan-your-trip/oregon-welcome-centers/pdx-welcome-center-travel-oregon']),
    'Meet a llama': dict(swap=('about twice a month, and therapy dogs come more often', 'from time to time, and therapy dogs come far more often'), sources=['https://flypdx.com/DogTherapyProgram', 'https://katu.com/news/local/therapy-dogs-llamas-greet-travelers-at-pdx-ahead-of-holiday-travel-dog-portland-international-airport-oregon-flight-flying']),
    'Find a private room for your baby': dict(swap=(", and the children's play areas too", '')),
}
for t in airport:
    fix = CHECKED.get(t['heading'], {})
    if 'swap' in fix:
        assert any(fix['swap'][0] in p for p in t['text']), t
        t['text'] = [p.replace(*fix['swap']) for p in t['text']]
    t['sources'] = fix.get('sources', t['sources'])

for name, data in dict(neighborhoods=hoods, areas=intros, trips=trips, walks=walks, trivia=trivia, tips=tips, airport=airport).items():
    text = json.dumps(data, ensure_ascii=False, indent=1)
    assert '[NEED' not in text, (name, re.findall(r'.{80}\[NEED.{40}', text))
    (OUT / f'{name}.json').write_text(text + '\n')
print(f'{len(places)} places, {len(hoods)} neighborhoods, {len(intros)} introductions, {len(trips)} trips, {len(walks)} walks ({sum(len(w["stops"]) for w in walks)} stops), {len(trivia)} questions, {len(tips)} + {len(airport)} tips')
print('kept as they were:', kept)
print(f'{sum("official" not in d for d, _ in places.values())} places have no official link. {sum("sources" not in d for d, _ in places.values())} have no source.')
for w in walks:
    for s in w['stops']:
        if not s['sources']: print('no source on stop:', w['slug'], '|', s['name'])
for h in hoods:
    if not h['sources']: print('no source:', h['name'])
