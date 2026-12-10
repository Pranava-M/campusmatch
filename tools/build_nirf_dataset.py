"""Build CampusMatch's real dataset from NIRF 2025 filings.

Every number below was read from the college's own "Data Submitted by Institution
for India Rankings 2025" PDF on nirfindia.org (Engineering category), section
"Placement & Higher Studies", table "UG [4 Years Program(s)]". The source URL is
kept on every row so anyone can check it.

What NIRF gives: graduates in minimum time, students placed, median salary of
placed graduates, students going to higher studies, for three graduating batches.
What NIRF does NOT give: branch-wise numbers, average salary. So every row here is
college-wide ("ALL_UG"). See docs/DATASET.md for caveats.

Run:  python3 tools/build_nirf_dataset.py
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


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / "cities.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["name", "state", "latitude", "longitude"])
        w.writerows(CITIES)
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
    print(f"{len(CITIES)} cities, {len(COLLEGES)} colleges, {rows} rows -> {OUT}")


if __name__ == "__main__":
    main()
