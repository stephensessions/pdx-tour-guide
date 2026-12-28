"""Loads the approved copy into the app: python3 scripts/import-copy.py <folder with batch-*.md>   (needs pyyaml)

Entries with no source go in too (Stephen, 2026-12-24), and are counted at the end. Gaps marked [NEED: ...] never reach the app.
The copy's own notes are private, so keep its folder outside this public repo.
"""
import json, re, sys
from pathlib import Path
import yaml

COPY, ROOT = Path(sys.argv[1]), Path(__file__).parent.parent
PLACES, EATS, OUT = ROOT / 'src/content/places', ROOT / 'src/content/restaurants', ROOT / 'src/data/copy'
EATS.mkdir(exist_ok=True)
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
# Checked 2026-12-27. Two addresses only answer with www, and two didn't answer at all, so those pages offer a web search.
WWW, NO_ANSWER = ('https://jakesgrill.com', 'https://theturningpeel.com'), ('https://dovevivipizza.co', 'https://www.geisergrand.com')
def official(v):
    if not isinstance(v, dict) or '[NEED' in str(v) or v['url'] in NO_ANSWER: return None
    return {**v, 'url': v['url'].replace('https://', 'https://www.')} if v['url'] in WWW else v

# Since copy version 8, a story ends with a list of facts in bold labels. The page shows that list as "Before you go".
LABELS = {'Parking': 'parking', 'What to bring': 'bring', 'Timing': 'timing', 'Address': 'address', 'Price': 'price', 'Phone': 'phone'}
def before_you_go(slug, body):
    story, found = re.split(r'\n+(?=- \*\*)', body, maxsplit=1)[0], re.findall(r'^- \*\*(.+?):\*\* (.+)$', body, re.M)
    if not found: return body, None
    assert story + '\n\n' + '\n'.join(f'- **{a}:** {b}' for a, b in found) == body, f'{slug}: the list at the end is not in the usual shape'
    return story, {LABELS[a]: re.sub(r'\*([^*\n]+)\*', r'\1', b.strip()) for a, b in found}

# --- the food groups people can filter by; the copy's own `cuisine` is too exact for that ---
FOOD = {
    'Thai and Vietnamese': 'langbaan eem nongs-khao-man-gai paadee yaowarat luc-lac ha-vl rose-vl-deli memoire-ca-phe the-paper-bridge pho-oregon',
    'Chinese, Japanese and Korean': 'chins-kitchen hk-cafe duck-house kennys-noodle-house murata behind-the-museum-cafe obon-shokudo jeju han-oak xiao-ye',
    'Indian, Burmese and Filipino': 'bollywood-theater mirisata rangoon-bistro sun-rice',
    'Latin American and Caribbean': 'andina casa-zoraya pambiche kiikibaa mole-mole guero taqueria-los-punales birrieria-la-plaza kann',
    'African and Middle Eastern': 'queen-of-sheba abyssinian-kitchen akadi ya-hala hodas mediterranean-exploration-company',
    'French, Italian and European': 'maurice st-jack le-pigeon canard grassa gabbianos nostrana kachka viking-soul-food swiss-hibiscus ottos-sausage-kitchen old-spaghetti-factory',
    'Pizza': 'escape-from-new-york-pizza dove-vivi lovelys-fifty-fifty apizza-scholls kens-artisan-pizza turning-peel',
    'Steak, seafood and barbecue': 'jakes-grill ringside-steakhouse southpark-seafood ox clydes-prime-rib podnahs-pit lil-barbecue matts-bbq peoples-pig jakes-famous-crawfish',
    'American and Northwest': 'higgins mothers-bistro skyline-restaurant screen-door javelina hubers-cafe',
    'Breakfast and cafes': 'fried-egg-im-in-love fullers-coffee-shop tin-shed gateway-breakfast-house sweedeedee nite-hawk-cafe cathedral-coffee bipartisan-cafe dockside-saloon bertie-lous-cafe',
    'Bakeries and sweets': 'kens-artisan-bakery papa-haydn pips-original-doughnuts helen-bernhard-bakery lauretta-jeans salt-and-straw-alberta voodoo-doughnut',
    'Bars and pub food': 'hale-pele heavenly-creatures alibi-tiki-lounge nicks-famous-coney-island horse-brass-pub zachs-shack the-sports-bra kellys-olympian',
}
food = {slug: group for group, slugs in FOOD.items() for slug in slugs.split()}
# Seven of the 99 were written earlier, as places. The details below come from their own entries.
ALSO_EATS = {
    'hubers-cafe': ('Restaurant and bar', 'Roast turkey and Spanish coffee', '1879', 'classic'),
    'the-sports-bra': ('Sports bar', 'Burgers, wings and Vietnamese-style ribs', '2022', 'newer'),
    'salt-and-straw-alberta': ('Ice cream shop', 'Ice cream', '2011', 'established'),
    'old-spaghetti-factory': ('Restaurant', 'Italian American', '1969', 'classic'),
    'jakes-famous-crawfish': ('Restaurant', 'Northwest seafood', '1892', 'classic'),
    'kellys-olympian': ('Bar', 'Drinks and bar food', '1902', 'classic'),
    'voodoo-doughnut': ('Doughnut shop', 'Doughnuts', '2003', 'established'),
}

# --- places and the neighborhoods written in the same format ---
existing = {p.stem: yaml.safe_load(p.read_text().split('---')[1]) for p in PLACES.glob('*.md')}
places, eats, hoods = {}, {}, []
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
        d['sources'] = d.get('sources') or []
        d['checked'] = None if '[NEED' in str(d.get('checked')) else str(d['checked'])
        at = d['at'] if isinstance(d['at'], list) and slug not in NO_PIN else None
        if 'in_a_sentence' in d:
            hoods.append(dict(name=d['name'], sentence=d['in_a_sentence'], at=at, text=paras(body), start=clean(d['start_here']), look=clean(d['look_for']) or [], goodFor=clean(d['good_for']), places=d['linked_places'], official=official(d['official']), sources=d['sources'], checked=d['checked']))
            continue
        if d.get('category') == 'restaurant':
            e = dict(name=d['name'], summary=d['summary'], at=at, area=d['area'], part=re.findall(r'^Part of the city: `(\w+)`', s[:m.start()], re.M)[-1], kind=d['kind'], cuisine=d['cuisine'], food=None if d.get('surprise') else food[slug],
                     opened=clean(d.get('opened')), era=d.get('era') or None, surprise=d.get('surprise'), tip=clean(d.get('tip')), official=official(d['official']), sources=d['sources'], checked=d['checked'])
            eats['number-100' if d.get('surprise') else slug] = ({k: v for k, v in e.items() if v is not None}, body)
            continue
        says = re.findall(r'^Part of the city: `(\w+)`', s[:m.start()], re.M)
        e = dict(name=d['name'], summary=d['summary'], order=d.get('order') or 100 + n, at=at, area=d['area'], region=d.get('region'), part=None if d.get('region') else PARTS.get(n) or ({'citywide': None}.get(says[-1], says[-1]) if says else None),
                 entry=d['entry'], setting=d['setting'], tip=clean(d.get('tip')), official=official(d['official']), when=clean(d.get('when')), time_needed=clean(d.get('time_needed')), best_time=clean(d.get('best_time')),
                 getting_there=clean(d.get('getting_there')), access=clean(d.get('access')), dogs=clean(d.get('dogs')), good_for=clean(d.get('good_for')), look_for=clean(d.get('look_for')), nearby=d.get('nearby'), sources=d['sources'] or None, checked=d['checked'] if d['sources'] else None)
        body, e['visit'] = before_you_go(slug, body)
        places[slug] = ({k: v for k, v in e.items() if v is not None}, body)
kept = sorted(set(existing) - set(places))  # in the app, but not in this folder
for p in PLACES.glob('*.md'):
    if p.stem not in kept: p.unlink()
for p in EATS.glob('*.md'): p.unlink()
for slug, (kind, cuisine, opened, era) in ALSO_EATS.items(): places[slug][0]['eat'] = dict(kind=kind, cuisine=cuisine, food=food[slug], opened=opened, era=era)
listed = [s for s in eats if s != 'number-100'] + list(ALSO_EATS)
assert len(listed) == 99 and 'number-100' in eats, f'The section promises 99 and one surprise, but has {len(listed)}'
def write(folder, slug, d, body): (folder / f'{slug}.md').write_text('---\n' + yaml.safe_dump(d, sort_keys=False, allow_unicode=True, width=10000, default_flow_style=None) + f'---\n{body}\n')
for slug, (d, body) in eats.items(): write(EATS, slug, d, body)
for slug, (d, body) in places.items():
    if 'nearby' in d: d['nearby'] = [x for x in d['nearby'] if x in places or x in kept]
    write(PLACES, slug, d, body)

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
    'Meet a llama': dict(sources=['https://flypdx.com/DogTherapyProgram', 'https://katu.com/news/local/therapy-dogs-llamas-greet-travelers-at-pdx-ahead-of-holiday-travel-dog-portland-international-airport-oregon-flight-flying']),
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
print(f'{len(listed)} restaurants and one surprise')
print('kept as they were:', kept)
print(f'{sum("official" not in d for d, _ in places.values())} places have no official link. {sum("sources" not in d for d, _ in places.values())} have no source.')
for w in walks:
    for s in w['stops']:
        if not s['sources']: print('no source on stop:', w['slug'], '|', s['name'])
for h in hoods:
    if not h['sources']: print('no source:', h['name'])
