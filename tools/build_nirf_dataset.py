"""Build CampusMatch's real dataset from NIRF 2025 filings.

Every number below was read from the college's own "Data Submitted by Institution
for India Rankings 2025" PDF on nirfindia.org (Engineering category), section
"Placement & Higher Studies", table "UG [4 Years Program(s)]". The source URL is
kept on every row so anyone can check it.

What NIRF gives: graduates in minimum time, students placed, median salary of
placed graduates, students going to higher studies, for three graduating batches.
What NIRF does NOT give: branch-wise numbers, average salary. So every row here is
college-wide ("ALL_UG"). See docs/DATASET.md for caveats.

Run:  pip install geonamescache && python3 tools/build_nirf_dataset.py
"""
import csv
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "backend/src/main/resources/data/real"
PDF = "https://www.nirfindia.org/nirfpdfcdn/2025/pdf/Engineering/{}.pdf"
# Filings not available on nirfindia.org's CDN, taken from the copy the institution publishes itself
SOURCE_OVERRIDES = {
    "IR-E-U-1119": "https://mahindrauniversity.edu.in/wp-content/uploads/2025/02/NIRF_2025.pdf",
}

CITIES = [
    ("Coimbatore", "Tamil Nadu", 11.0168, 76.9558),
    ("Chennai", "Tamil Nadu", 13.0827, 80.2707),
    ("Bengaluru", "Karnataka", 12.9716, 77.5946),
    ("Hyderabad", "Telangana", 17.3850, 78.4867),
]

# code, NIRF id, name, city, state, lat, lng (approximate campus location),
# NIRF 2025 engineering rank used for scoring, rank label shown to users, type, note
COLLEGES = [
    ("CBE-PSGCT", "IR-E-C-37013", "PSG College of Technology", "Coimbatore", "Tamil Nadu", 11.0247, 77.0028, 67, "67", "Autonomous college", ""),
    ("CBE-SKCET", "IR-E-C-36995", "Sri Krishna College of Engineering and Technology", "Coimbatore", "Tamil Nadu", 10.9385, 76.9550, 100, "100", "Autonomous college", ""),
    ("CBE-CIT", "IR-E-C-36969", "Coimbatore Institute of Technology", "Coimbatore", "Tamil Nadu", 11.0282, 77.0273, 101, "101-150", "Autonomous college", ""),
    ("CBE-KCT", "IR-E-C-36926", "Kumaraguru College of Technology", "Coimbatore", "Tamil Nadu", 11.0782, 76.9886, 151, "151-200", "Autonomous college", ""),
    ("CBE-KITS", "IR-E-U-0460", "Karunya Institute of Technology and Sciences", "Coimbatore", "Tamil Nadu", 10.9370, 76.7440, 101, "101-150", "Deemed university", ""),
    ("CHE-IITM", "IR-E-U-0456", "Indian Institute of Technology Madras", "Chennai", "Tamil Nadu", 12.9916, 80.2336, 1, "1", "Institute of National Importance", ""),
    ("CHE-SRM", "IR-E-U-0473", "SRM Institute of Science and Technology", "Chennai", "Tamil Nadu", 12.8231, 80.0442, 14, "14", "Deemed university", "The filing covers all SRM IST campuses. The map shows Kattankulathur."),
    ("CHE-ANNA", "IR-E-U-0439", "Anna University", "Chennai", "Tamil Nadu", 13.0110, 80.2354, 20, "20", "State university", "University departments in Chennai (CEG, ACT and MIT campuses)."),
    ("CHE-SIMATS", "IR-E-I-1441", "Saveetha Institute of Medical and Technical Sciences", "Chennai", "Tamil Nadu", 13.0270, 80.0170, 45, "45", "Deemed university", ""),
    ("CHE-SSN", "IR-E-C-16604", "Sri Sivasubramaniya Nadar College of Engineering", "Chennai", "Tamil Nadu", 12.7516, 80.1960, 47, "47", "Autonomous college", "Campus at Kalavakkam, south of Chennai."),
    ("CHE-SIST", "IR-E-U-0474", "Sathyabama Institute of Science and Technology", "Chennai", "Tamil Nadu", 12.8727, 80.2219, 67, "67", "Deemed university", ""),
    ("CHE-VELTECH", "IR-E-U-0489", "Vel Tech Rangarajan Dr. Sagunthala R&D Institute of Science and Technology", "Chennai", "Tamil Nadu", 13.1745, 80.0978, 87, "87", "Deemed university", ""),
    ("CHE-REC", "IR-E-C-16626", "Rajalakshmi Engineering College", "Chennai", "Tamil Nadu", 13.0080, 80.0040, 101, "101-150", "Autonomous college", ""),
    ("BLR-MSRIT", "IR-E-C-1331", "M. S. Ramaiah Institute of Technology", "Bengaluru", "Karnataka", 13.0306, 77.5649, 75, "75", "Autonomous college", ""),
    ("BLR-CHRIST", "IR-E-U-0217", "Christ University", "Bengaluru", "Karnataka", 12.8640, 77.4380, 76, "76", "Deemed university", "Engineering is at the Kengeri campus."),
    ("BLR-JAIN", "IR-E-U-0223", "Jain University", "Bengaluru", "Karnataka", 12.6425, 77.4405, 84, "84", "Deemed university", "Engineering is at Jain Global Campus, Kanakapura Road."),
    ("BLR-RVCE", "IR-E-C-1269", "R. V. College of Engineering", "Bengaluru", "Karnataka", 12.9237, 77.4987, 101, "101-150", "Autonomous college", ""),
    ("BLR-PES", "IR-E-U-0733", "PES University", "Bengaluru", "Karnataka", 12.9345, 77.5345, 101, "101-150", "Private university", ""),
    ("HYD-IITH", "IR-E-U-0013", "Indian Institute of Technology Hyderabad", "Hyderabad", "Telangana", 17.5934, 78.1230, 7, "7", "Institute of National Importance", "Campus at Kandi, Sangareddy, about 45 km from the city centre."),
    ("HYD-IIITH", "IR-E-U-0014", "International Institute of Information Technology Hyderabad", "Hyderabad", "Telangana", 17.4455, 78.3489, 38, "38", "Deemed university", ""),
    ("HYD-JNTUH", "IR-E-U-0017", "Jawaharlal Nehru Technological University Hyderabad", "Hyderabad", "Telangana", 17.4933, 78.3915, 94, "94", "State university", ""),
    ("HYD-CBIT", "IR-E-C-25622", "Chaitanya Bharathi Institute of Technology", "Hyderabad", "Telangana", 17.3918, 78.3194, 151, "151-200", "Autonomous college", ""),
    ("HYD-VNR", "IR-E-C-19667", "VNR Vignana Jyothi Institute of Engineering and Technology", "Hyderabad", "Telangana", 17.5401, 78.3870, 151, "151-200", "Autonomous college", ""),
    ("CBE-AMRITA", "IR-E-U-0436", "Amrita Vishwa Vidyapeetham", "Coimbatore", "Tamil Nadu", 10.9027, 76.9006, 23, "23", "Deemed university", "The filing covers all Amrita campuses. The map shows the Coimbatore (Ettimadai) campus."),
    ("CBE-PSGITECH", "IR-E-C-50605", "PSG Institute of Technology and Applied Research", "Coimbatore", "Tamil Nadu", 11.0640, 77.1105, 101, "101-150", "Private college", ""),
    ("CHE-HITS", "IR-E-U-0454", "Hindustan Institute of Technology and Science", "Chennai", "Tamil Nadu", 12.8016, 80.2236, 101, "101-150", "Deemed university", "Campus at Padur on Old Mahabalipuram Road, south of Chennai."),
    ("BLR-NMIT", "IR-E-C-1352", "Nitte Meenakshi Institute of Technology", "Bengaluru", "Karnataka", 13.1290, 77.5871, 101, "101-150", "Autonomous college", ""),
    ("HYD-UCEOU", "IR-E-C-27616", "University College of Engineering, Osmania University", "Hyderabad", "Telangana", 17.4185, 78.5292, 101, "101-150", "Government university college", ""),
    ("HYD-MAHINDRA", "IR-E-U-1119", "Mahindra University", "Hyderabad", "Telangana", 17.5539, 78.4372, 101, "101-150", "Private university", ""),
]

# NIRF id -> rows of (graduating academic year, graduated in minimum time, placed, median salary Rs, higher studies)
PLACEMENTS = {
    "IR-E-C-37013": [("2021-22", 1244, 926, 650008, 114), ("2022-23", 1217, 902, 700000, 82), ("2023-24", 1114, 831, 700000, 83)],
    "IR-E-C-36995": [("2021-22", 1101, 993, 550000, 108), ("2022-23", 1115, 998, 600000, 110), ("2023-24", 1084, 991, 700000, 92)],
    "IR-E-C-36969": [("2021-22", 766, 680, 500000, 85), ("2022-23", 713, 646, 578000, 62), ("2023-24", 751, 660, 680000, 85)],
    "IR-E-C-36926": [("2021-22", 1287, 980, 400000, 222), ("2022-23", 1197, 970, 500000, 196), ("2023-24", 1229, 949, 500000, 208)],
    "IR-E-U-0460": [("2021-22", 913, 617, 336877, 97), ("2022-23", 829, 700, 350000, 99), ("2023-24", 833, 671, 300000, 76)],
    "IR-E-U-0456": [("2021-22", 388, 297, 1700000, 78), ("2022-23", 639, 496, 1663440, 96), ("2023-24", 714, 549, 1750000, 153)],
    "IR-E-U-0473": [("2021-22", 4260, 3960, 449000, 121), ("2022-23", 4195, 4031, 610000, 78), ("2023-24", 4552, 4210, 620000, 212)],
    "IR-E-U-0439": [("2021-22", 2633, 1669, 630000, 142), ("2022-23", 1961, 1593, 750000, 165), ("2023-24", 1588, 1149, 800000, 189)],
    "IR-E-I-1441": [("2021-22", 1154, 331, 359000, 72), ("2022-23", 1260, 349, 448000, 148), ("2023-24", 1269, 786, 472000, 172)],
    "IR-E-C-16604": [("2021-22", 1083, 905, 760000, 98), ("2022-23", 845, 677, 800000, 115), ("2023-24", 803, 624, 860000, 155)],
    "IR-E-U-0474": [("2021-22", 1452, 1186, 425000, 255), ("2022-23", 2243, 1356, 482102, 210), ("2023-24", 2801, 1502, 600000, 201)],
    "IR-E-U-0489": [("2021-22", 1873, 1010, 383000, 181), ("2022-23", 2273, 1328, 400000, 377), ("2023-24", 1596, 785, 400000, 326)],
    "IR-E-C-16626": [("2021-22", 1793, 1444, 456000, 289), ("2022-23", 1842, 1549, 471000, 242), ("2023-24", 1867, 1631, 540000, 201)],
    "IR-E-C-1331": [("2021-22", 1124, 897, 615000, 140), ("2022-23", 1121, 841, 800000, 167), ("2023-24", 1075, 787, 750000, 195)],
    "IR-E-U-0217": [("2021-22", 444, 38, 500000, 96), ("2022-23", 373, 280, 516000, 69), ("2023-24", 465, 86, 500000, 62)],
    "IR-E-U-0223": [("2021-22", 912, 389, 633000, 192), ("2022-23", 978, 421, 600000, 194), ("2023-24", 891, 344, 756000, 211)],
    "IR-E-C-1269": [("2021-22", 1062, 791, 850000, 80), ("2022-23", 1072, 762, 1000000, 95), ("2023-24", 1087, 786, 900000, 124)],
    "IR-E-U-0733": [("2021-22", 1360, 687, 900000, 161), ("2022-23", 1445, 788, 1200000, 238), ("2023-24", 1567, 1030, 1280000, 239)],
    "IR-E-U-0013": [("2021-22", 268, 237, 2000000, 21), ("2022-23", 293, 269, 2100000, 17), ("2023-24", 399, 306, 2100000, 37)],
    "IR-E-U-0014": [("2021-22", 155, 141, 3036000, 11), ("2022-23", 154, 140, 3030000, 14), ("2023-24", 188, 177, 3200000, 11)],
    "IR-E-U-0017": [("2021-22", 1150, 301, 502000, 307), ("2022-23", 1220, 652, 460000, 120), ("2023-24", 1301, 577, 500000, 397)],
    "IR-E-C-25622": [("2021-22", 962, 732, 630000, 180), ("2022-23", 1087, 763, 760000, 175), ("2023-24", 1226, 786, 600000, 189)],
    "IR-E-C-19667": [("2021-22", 1224, 728, 515000, 100), ("2022-23", 1161, 629, 525000, 79), ("2023-24", 1370, 877, 450000, 127)],
    "IR-E-U-0436": [("2021-22", 2058, 1621, 450000, 252), ("2022-23", 2267, 1834, 724000, 433), ("2023-24", 2634, 1879, 775000, 623)],
    "IR-E-C-50605": [("2021-22", 320, 273, 500000, 20), ("2022-23", 300, 264, 750000, 11), ("2023-24", 291, 247, 700000, 32)],
    "IR-E-U-0454": [("2021-22", 1274, 834, 450000, 34), ("2022-23", 942, 385, 465000, 95), ("2023-24", 918, 720, 465000, 140)],
    "IR-E-C-1352": [("2021-22", 1007, 950, 760000, 36), ("2022-23", 988, 834, 580000, 39), ("2023-24", 846, 680, 522000, 45)],
    "IR-E-C-27616": [("2021-22", 314, 265, 650000, 45), ("2022-23", 309, 234, 800000, 20), ("2023-24", 310, 220, 500000, 42)],
    "IR-E-U-1119": [("2021-22", 200, 69, 800000, 43), ("2022-23", 261, 82, 900000, 97), ("2023-24", 640, 301, 1005000, 332)],
}


RAW = Path(__file__).resolve().parent / "nirf_raw"

# Corrections where the gazetteer has a same-named place elsewhere, and places it lacks.
CITY_FIX = {
    "Aligarh": (27.8974, 78.0880), "Gorakhpur": (26.7606, 83.3732), "Kharagpur": (22.3460, 87.2320),
    "Raipur": (21.2514, 81.6296), "Dharwad": (15.4589, 75.0078), "Gautam Budh Nagar": (28.5355, 77.3910),
    "Kalavakkam": (12.7520, 80.2030), "Krishnan Koil": (9.5745, 77.6760), "Kurukshetra": (29.9695, 76.8783),
    "Surathkal": (13.0108, 74.7943), "Vaddeswaram": (16.4410, 80.6220),
}
# GeoNames first-level codes for India
STATES = {
    "01": "Andaman and Nicobar Islands", "02": "Andhra Pradesh", "03": "Assam", "05": "Chandigarh",
    "06": "Dadra and Nagar Haveli", "07": "Delhi", "09": "Gujarat", "10": "Haryana", "11": "Himachal Pradesh",
    "12": "Jammu and Kashmir", "13": "Kerala", "14": "Lakshadweep", "16": "Maharashtra", "17": "Manipur",
    "18": "Meghalaya", "19": "Karnataka", "20": "Nagaland", "21": "Odisha", "22": "Puducherry", "23": "Punjab",
    "24": "Rajasthan", "25": "Tamil Nadu", "26": "Tripura", "28": "West Bengal", "29": "Sikkim",
    "30": "Arunachal Pradesh", "31": "Mizoram", "32": "Daman and Diu", "33": "Goa", "34": "Bihar",
    "35": "Madhya Pradesh", "36": "Uttar Pradesh", "37": "Chhattisgarh", "38": "Jharkhand", "39": "Uttarakhand",
    "40": "Telangana", "41": "Ladakh",
}
NATIONAL = ("Indian Institute of Technology", "National Institute of Technology", "Indian Institute of Information",
            "Indian Institute of Engineering", "Indian Institute of Space", "Indraprastha Institute",
            "Atal Bihari Vajpayee", "Malaviya National", "Motilal Nehru", "Sardar Vallabhbhai", "Visvesvaraya National",
            "Maulana Azad National", "Dr. B R Ambedkar", "Rajiv Gandhi Institute of Petroleum", "Sant Longowal")


def unicode_name(text):
    import unicodedata
    return unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()


def gazetteer():
    """Indian cities and towns of 50,000+ people, from the offline GeoNames copy in the geonamescache package."""
    import geonamescache
    best = {}
    for c in all_places().values():
        if c["countrycode"] != "IN" or c["population"] < 50000:
            continue
        state = STATES.get(c["admin1code"])
        if not state:
            continue
        key = (c["name"], state)
        if key not in best or c["population"] > best[key]["pop"]:
            best[key] = {"name": unicode_name(c["name"]), "state": state, "lat": c["latitude"], "lng": c["longitude"],
                         "pop": c["population"]}
    return sorted(best.values(), key=lambda c: -c["pop"])


_ALL = None


def all_places():
    """Every Indian place of 1,000+ people in GeoNames (cached)."""
    global _ALL
    if _ALL is None:
        import geonamescache
        _ALL = geonamescache.GeonamesCache(min_city_population=1000).get_cities()
    return _ALL


def plain(text):
    import unicodedata
    return unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()


def city_point(name, state, places):
    if name in CITY_FIX:
        return CITY_FIX[name]
    for p in places:
        if plain(p["name"]) == plain(name) and p["state"] == state:
            return (p["lat"], p["lng"])
    import geonamescache  # smaller towns: any size, same state
    for c in all_places().values():
        names = [c["name"], *c.get("alternatenames", [])]
        if c["countrycode"] == "IN" and STATES.get(c["admin1code"]) == state and any(plain(n) == plain(name) for n in names):
            return (c["latitude"], c["longitude"])
    # Not filed under the expected state in GeoNames: take the largest place of that name
    hits = [c for c in all_places().values()
            if c["countrycode"] == "IN" and any(plain(n) == plain(name) for n in [c["name"], *c.get("alternatenames", [])])]
    if hits:
        top = max(hits, key=lambda c: c["population"])
        return (top["latitude"], top["longitude"])
    raise SystemExit(f"No coordinates for {name}, {state}: add it to CITY_FIX")


def kind_of(name):
    if name.startswith(NATIONAL):
        return "Institute of National Importance"
    if any(w in name for w in ("University", "Vidyapeetham", "Vidyapith", "Academy", "Foundation", "UPES",
                               "Symbiosis", "Institute of Science", "Deemed", "Jamia", "Siksha", "Kalinga",
                               "Shanmugha", "Saveetha", "Sathyabama", "Vellore", "Birla Institute", "Thapar",
                               "Institute of Chemical", "Banasthali")):
        return "University"
    return "College"


def extra_colleges(places):
    """NIRF 2025 Engineering top 100, read from tools/nirf_raw (one PDF per college)."""
    known = {c[1] for c in COLLEGES}
    placements = {}
    for line in (RAW / "placements_top100_2025.txt").read_text().splitlines():
        nirf, year, grads, placed, median, higher = line.split("|")
        placements.setdefault(nirf, []).append((year, int(grads), int(placed), int(median), int(higher)))
    out, used = [], {}
    for line in (RAW / "engineering_top100_2025.txt").read_text().splitlines():
        nirf, name, city, state, rank = line.split("|")
        if nirf in known or nirf not in placements:
            continue
        lat, lng = city_point(city, state, places)
        # Several colleges in one city: spread their pins a little so each can be clicked
        n = used.get(city, 0)
        used[city] = n + 1
        if n:
            import math
            ang = n * 2.399963  # golden angle
            lat += 0.014 * math.sqrt(n) * math.cos(ang)
            lng += 0.014 * math.sqrt(n) * math.sin(ang)
        code = "N-" + nirf.replace("IR-E-", "")
        out.append((code, nirf, name, city, state, round(lat, 4), round(lng, 4), int(rank), rank, kind_of(name),
                    "Map position is approximate: the city's location, not the exact campus."))
        PLACEMENTS[nirf] = placements[nirf]
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    places = gazetteer()
    COLLEGES.extend(extra_colleges(places))

    # Search centres: the four original cities, every college town, and every city or town of 50,000+ people.
    cities, seen, places_seen = [], set(), set()
    def add(name, state, lat, lng):
        if (plain(name), state) in places_seen:
            return
        places_seen.add((plain(name), state))
        label = name if name not in seen else f"{name} ({state})"
        if label in seen:
            return
        seen.add(label)
        cities.append((label, state, round(lat, 4), round(lng, 4)))
    for c in CITIES:
        add(*c)
    for _code, _nirf, _name, city, state, *_ in COLLEGES:
        if city not in seen:
            lat, lng = city_point(city, state, places)
            add(city, state, lat, lng)
    for p in places:
        add(p["name"], p["state"], p["lat"], p["lng"])

    with open(OUT / "cities.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["name", "state", "latitude", "longitude"])
        w.writerows(cities)
    with open(OUT / "colleges.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["code", "name", "city", "state", "latitude", "longitude", "naacGrade", "nirfRank",
                    "nirfRankLabel", "institutionType", "established", "dataNote"])
        for code, _nirf, name, city, state, lat, lng, rank, label, kind, note in COLLEGES:
            w.writerow([code, name, city, state, lat, lng, "", rank, label, kind, "", note])
    rows = 0
    with open(OUT / "branch_stats.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["collegeCode", "branch", "year", "graduating", "placed", "medianLpa", "averageLpa",
                    "highestLpa", "higherStudies", "source"])
        for code, nirf, *_ in COLLEGES:
            for academic_year, grads, placed, median_rs, higher in PLACEMENTS[nirf]:
                passing_year = int(academic_year[:4]) + 1  # "2023-24" graduated in 2024
                w.writerow([code, "ALL_UG", passing_year, grads, placed, round(median_rs / 100000, 2), "", "",
                            higher, SOURCE_OVERRIDES.get(nirf, PDF.format(nirf))])
                rows += 1
    # College names for the landing page's marquee
    import json
    names = sorted({c[2] for c in COLLEGES})
    (Path(__file__).resolve().parent.parent / "frontend/src/lib/collegeNames.json").write_text(json.dumps(names, indent=0) + "\n")
    print(f"{len(cities)} cities, {len(COLLEGES)} colleges, {rows} rows -> {OUT}")


if __name__ == "__main__":
    main()
