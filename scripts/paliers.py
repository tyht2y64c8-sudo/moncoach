"""Recalcule src/lib/paliers.ts à partir des données ouvertes d'OpenStreetlifting (CC0).

  git clone --depth 1 https://github.com/openstreetlifting/openstreetlifting DOSSIER
  python3 scripts/paliers.py DOSSIER/backend/data/competitions

Un palier = la charge que dépassent X % des compétiteurs de la catégorie (meilleure barre de chacun).
"""
import collections, csv, json, pathlib, sys

LIFTS = {"muscle_up": "BestMuscleUpKg", "traction": "BestPullUpKg", "dips": "BestDipsKg", "squat": "BestSquatKg"}
LIMITS = [66, 73, 80, 87, 94, 101]  # catégories hommes
TOP = [5, 20, 35, 50, 70, 85, 93, 97.5, 99.5]  # à garder identique à LEVELS dans src/lib/levels.ts
num = lambda v: float(v) if v else None


def category(body, declared):
    """Position dans la liste des catégories, d'après le poids de pesée, sinon la catégorie annoncée."""
    if body is None:
        if not declared: return None
        body = float(declared.strip("+-"))
        if "+" in declared: return len(LIMITS) if body >= LIMITS[-1] - 1 else None
    return next((i for i, l in enumerate(LIMITS) if body <= l + 0.05), len(LIMITS))


def percentile(sorted_values, p):
    i = (len(sorted_values) - 1) * p / 100; j = int(i); k = min(j + 1, len(sorted_values) - 1)
    return sorted_values[j] + (sorted_values[k] - sorted_values[j]) * (i - j)


best = collections.defaultdict(dict); rows = 0; events = set(); files = list(pathlib.Path(sys.argv[1]).rglob("entries.csv"))
for f in files:
    for r in csv.DictReader(open(f, encoding="utf8")):
        if r["Sex"] != "M": continue
        rows += 1; events.add(f)
        c = category(num(r["BodyweightKg"]), r.get("WeightClassKg") or "")
        if c is None: continue
        mine = best[c, r["FirstName"], r["LastName"], r["Disambiguation"]]
        marks = {l: num(r[n]) for l, n in LIFTS.items()}
        if num(r["TotalKg"]) and None not in marks.values(): marks["total"] = num(r["TotalKg"])
        for l, v in marks.items():
            if v is not None: mine[l] = max(mine.get(l, 0), v)

out = {}
names = [f"-{l} kg" for l in LIMITS] + [f"+{LIMITS[-1]} kg"]
for i, name in enumerate(names):
    out[name] = {}
    for track in [*LIFTS, "total"]:
        values = [sorted(v[track] for k, v in best.items() if k[0] == j and track in v) for j in range(len(names))]
        steps = [0]
        for p in TOP:
            # Les catégories voisines comptent un peu : lisse celles qui ont peu de compétiteurs.
            w = {j: len(values[j]) * (1 if j == i else 0.3) for j in range(max(0, i - 1), min(len(names), i + 2)) if values[j]}
            kg = sum(percentile(values[j], p) * w[j] for j in w) / sum(w.values())
            steps.append(max(round(kg / 2.5) * 2.5, steps[-1] + 2.5))
        out[name][track] = [int(s) if s == int(s) else s for s in steps]
path = pathlib.Path(__file__).parent.parent / "src/lib/paliers.ts"
head = f"// Produit par scripts/paliers.py ({rows} participations, {len(events)} compétitions hommes, OpenStreetlifting). Ne pas modifier à la main.\nexport const COMPETITIONS = {len(events)};\nexport const PALIERS: Record<string, Record<string, number[]>> = "
path.write_text(head + "{\n" + ",\n".join(f'  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v)}' for k, v in out.items()) + "\n};\n", encoding="utf8")
print(f"{rows} participations, {len(events)} compétitions, {len(best)} athlètes par catégorie")
