"""Generate the fictional demo dataset used by CampusMatch.

Every college here is invented. The numbers follow realistic patterns
(CSE-family branches place better and pay more, bigger cities pay more,
stronger colleges have higher NAAC grades) so the scoring has something
meaningful to rank. Replace this data with real placement-cell or NIRF
figures through the admin CSV import.

Run:  python3 tools/generate_demo_data.py
"""
import csv
import math
import random
from pathlib import Path

random.seed(2026)
OUT = Path(__file__).resolve().parent.parent / "backend/src/main/resources/data/demo"
YEARS = [2024, 2025, 2026]

CITIES = [
    # name, state, lat, lng, salary factor
    ("Coimbatore", "Tamil Nadu", 11.0168, 76.9558, 0.95),
    ("Chennai", "Tamil Nadu", 13.0827, 80.2707, 1.00),
    ("Bengaluru", "Karnataka", 12.9716, 77.5946, 1.10),
    ("Hyderabad", "Telangana", 17.3850, 78.4867, 1.05),
    ("Pune", "Maharashtra", 18.5204, 73.8567, 1.00),
]

NAMES = {
    "Coimbatore": ["Banyan Institute of Technology", "Silverline College of Engineering",
                   "Westgate Engineering College", "Nilgiri Foothills Institute of Technology",
                   "Orchid Valley College of Engineering", "Mill City Institute of Technology",
                   "Sunpeak University of Engineering", "Riverbend College of Technology"],
    "Chennai": ["Bayshore Institute of Technology", "Marina Coast College of Engineering",
                "Lighthouse Engineering College", "Coromandel Institute of Science and Technology",
                "Harbourview University of Engineering", "Palmgrove College of Engineering",
                "Southwind Institute of Technology"],
    "Bengaluru": ["Jacaranda Institute of Technology", "Lakeview College of Engineering",
                  "Hilltop University of Engineering", "Silicon Plateau Institute of Technology",
                  "Redwood College of Engineering", "Northstar Institute of Technology",
                  "Granite Ridge Engineering College"],
    "Hyderabad": ["Deccan Crest College of Engineering", "Rockgarden Institute of Technology",
                  "Lotus Pond Engineering College", "Skyline University of Technology",
                  "Twin Lakes College of Engineering", "Citadel Institute of Technology",
                  "Pearlstone Institute of Technology"],
    "Pune": ["Western Ghats Institute of Technology", "Riverside College of Engineering",
             "Fort Hill Institute of Technology", "Monsoon Valley College of Engineering",
             "Plateau University of Technology", "Bluebell Institute of Technology",
             "Kingfisher College of Engineering"],
}

# branch: (size range, placement range, salary factor, chance the college offers it)
BRANCHES = {
    "CSE":   ((120, 300), (0.74, 0.97), 1.00, 1.0),
    "IT":    ((60, 180),  (0.72, 0.95), 0.97, 0.7),
    "AIDS":  ((60, 150),  (0.70, 0.94), 0.98, 0.6),
    "AIML":  ((60, 120),  (0.70, 0.94), 1.00, 0.4),
    "CSBS":  ((40, 70),   (0.72, 0.95), 0.96, 0.25),
    "ECE":   ((60, 180),  (0.62, 0.90), 0.88, 1.0),
    "EEE":   ((60, 120),  (0.52, 0.85), 0.80, 0.9),
    "MECH":  ((60, 180),  (0.45, 0.80), 0.74, 0.9),
    "CIVIL": ((40, 120),  (0.38, 0.74), 0.68, 0.6),
}

ROLES = [
    ("FRONTEND", "Frontend Developer", "Software",
     {"CSE": 1, "IT": 1, "CSBS": 0.9, "AIDS": 0.8, "AIML": 0.8, "ECE": 0.5}, "React|TypeScript|CSS|Accessibility"),
    ("BACKEND_JAVA", "Java Backend Developer", "Software",
     {"CSE": 1, "IT": 1, "CSBS": 0.9, "AIDS": 0.7, "AIML": 0.7, "ECE": 0.5}, "Java|Spring Boot|SQL|REST APIs"),
    ("FULLSTACK", "Full Stack Developer", "Software",
     {"CSE": 1, "IT": 1, "CSBS": 0.9, "AIDS": 0.8, "AIML": 0.8, "ECE": 0.5}, "Java|React|SQL|Git"),
    ("DEVOPS", "DevOps and Cloud Engineer", "Software",
     {"CSE": 1, "IT": 1, "CSBS": 0.7, "AIDS": 0.6, "ECE": 0.5, "EEE": 0.3}, "Linux|Docker|AWS|CI/CD"),
    ("QA", "QA and Test Engineer", "Software",
     {"CSE": 0.9, "IT": 0.9, "CSBS": 0.8, "AIDS": 0.7, "AIML": 0.7, "ECE": 0.7, "EEE": 0.6, "MECH": 0.3},
     "Selenium|Java|Test design"),
    ("DATA_ANALYST", "Data Analyst", "Data",
     {"AIDS": 1, "CSBS": 0.9, "AIML": 0.9, "CSE": 0.8, "IT": 0.8, "ECE": 0.4, "MECH": 0.3},
     "SQL|Python|Excel|Power BI"),
    ("ML_ENGINEER", "Machine Learning Engineer", "Data",
     {"AIML": 1, "AIDS": 1, "CSE": 0.8, "IT": 0.6, "ECE": 0.4}, "Python|PyTorch|Statistics"),
    ("BUSINESS_ANALYST", "Business Analyst", "Business",
     {"CSBS": 1, "CSE": 0.7, "IT": 0.7, "AIDS": 0.7, "ECE": 0.4, "EEE": 0.4, "MECH": 0.4, "CIVIL": 0.4},
     "Excel|SQL|Communication"),
    ("EMBEDDED", "Embedded Systems Engineer", "Electronics",
     {"ECE": 1, "EEE": 0.9, "CSE": 0.5}, "C|Microcontrollers|RTOS"),
    ("VLSI", "VLSI Design Engineer", "Electronics", {"ECE": 1, "EEE": 0.7}, "Verilog|Digital design"),
    ("ELECTRICAL", "Electrical Design Engineer", "Core engineering", {"EEE": 1, "ECE": 0.5}, "Power systems|AutoCAD"),
    ("MECH_DESIGN", "Mechanical Design Engineer", "Core engineering", {"MECH": 1}, "SolidWorks|GD&T|CAD"),
    ("SITE_ENGINEER", "Civil Site Engineer", "Core engineering", {"CIVIL": 1, "MECH": 0.3}, "AutoCAD|Estimation"),
]


def naac(q):
    for grade, cut in [("A++", 0.85), ("A+", 0.68), ("A", 0.5), ("B++", 0.32), ("B+", 0.18)]:
        if q >= cut:
            return grade
    return "B"


def offset(lat, lng, max_km):
    d = random.uniform(3, max_km)
    a = random.uniform(0, 2 * math.pi)
    return (round(lat + d * math.cos(a) / 111.0, 5),
            round(lng + d * math.sin(a) / (111.0 * math.cos(math.radians(lat))), 5))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    cities, colleges, stats = [], [], []
    rank_pool = list(range(38, 190))
    random.shuffle(rank_pool)
    for city, state, lat, lng, city_factor in CITIES:
        cities.append([city, state, lat, lng])
        for i, name in enumerate(NAMES[city]):
            q = random.betavariate(2.2, 2.0)
            code = f"{city[:3].upper()}{i + 1:02d}"
            clat, clng = offset(lat, lng, 34 if i % 3 else 20)
            nirf = rank_pool.pop() if q > 0.72 else ""
            kind = random.choice(["Autonomous", "Private", "Private", "Deemed university"]) if q > 0.4 \
                else random.choice(["Private", "Affiliated"])
            colleges.append([code, name, city, state, clat, clng, naac(q), nirf, kind, random.randint(1978, 2012)])
            drift = random.uniform(-0.035, 0.045)  # placement trend per year
            for branch, ((s0, s1), (p0, p1), sal, chance) in BRANCHES.items():
                if random.random() > chance:
                    continue
                size = int(random.uniform(s0, s1) * (0.7 + 0.6 * q))
                base_rate = p0 + (p1 - p0) * (0.25 + 0.75 * q) + random.uniform(-0.04, 0.04)
                base_median = (3.6 + 5.2 * q ** 1.3) * sal * city_factor
                for k, year in enumerate(YEARS):
                    grads = max(20, int(size * random.uniform(0.92, 1.06)))
                    rate = min(0.99, max(0.25, base_rate + drift * (k - 2) + random.uniform(-0.02, 0.02)))
                    placed = int(round(grads * rate))
                    median = round(base_median * (1 + 0.04 * (k - 2)) * random.uniform(0.96, 1.04), 2)
                    average = round(median * random.uniform(1.04, 1.2), 2)
                    highest = round(median * random.uniform(3.0, 7.5) + (12 if q > 0.8 else 0), 1)
                    stats.append([code, branch, year, grads, placed, median, average, highest])

    def write(name, header, rows):
        with open(OUT / name, "w", newline="") as f:
            w = csv.writer(f)
            w.writerow(header)
            w.writerows(rows)

    write("cities.csv", ["name", "state", "latitude", "longitude"], cities)
    write("colleges.csv", ["code", "name", "city", "state", "latitude", "longitude", "naacGrade",
                           "nirfRank", "institutionType", "established"], colleges)
    write("branch_stats.csv", ["collegeCode", "branch", "year", "graduating", "placed",
                               "medianLpa", "averageLpa", "highestLpa"], stats)
    # roles.csv is shared by both datasets and lives one folder up; it is maintained by hand.
    print(f"{len(cities)} cities, {len(colleges)} colleges, {len(stats)} branch-year rows, {len(ROLES)} roles")


if __name__ == "__main__":
    main()
