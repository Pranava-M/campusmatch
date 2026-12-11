# The CampusMatch dataset

CampusMatch ships with two datasets. `campusmatch.dataset` in `application.yml` picks one.

| Dataset | Folder | What it is |
|---|---|---|
| `real` (default) | `backend/src/main/resources/data/real/` | 110 real engineering colleges in 25 states and union territories, from their NIRF 2025 filings, and 1,139 cities and towns to search from |
| `demo` | `backend/src/main/resources/data/demo/` | 37 fictional colleges with branch-wise numbers, for demos and tests |

Job roles and their branch weights (`data/roles.csv`) are shared by both.

## Where the real numbers come from

Every college ranked by NIRF (National Institutional Ranking Framework, Ministry of Education) publishes a
"Data Submitted by Institution" PDF. Its **Placement & Higher Studies** table for **UG [4 Years Program(s)]**
gives, for each of three graduating batches:

- students graduating in the minimum time
- students placed
- median salary of placed graduates (₹ per year)
- students selected for higher studies

`tools/build_nirf_dataset.py` holds every number exactly as filed, and the URL of the filing it came from.
Each row of `branch_stats.csv` keeps that URL in its `source` column, and the app shows it on the college page.
Run the script to rebuild the CSV files.

The 2025 filings cover the batches that graduated in 2022, 2023 and 2024. A batch that graduated in
academic year 2023-24 is stored with `year` 2024.

## What the data can and cannot tell you

**College-wide, not branch-wise.** NIRF does not split placement by branch, so every real row uses the
branch `ALL_UG` (all B.E./B.Tech branches). When a college has no branch-wise rows, the scoring engine
uses the college-wide row. It counts only the estimated share of graduates who fit the role (`allUgShare` in
`roles.csv`, for example 50% for software roles and 12% for mechanical design). The app says so on the college
page. Add branch-wise rows for a college (from its placement cell) through the admin import, and the engine
uses those instead.

**Median only.** NIRF gives no average salary, so the salary spread uses the default σ = 0.35. If you get an
average package from a placement report, add it as `averageLpa` and the model will use it.

**Self-reported and unaudited.** Colleges file these numbers themselves. An independent analysis by Avanti
Fellows found NIRF placement counts roughly consistent with national survey data, but salaries looked
inflated, and it discounted them by 20%. Treat salaries as an upper bound.

**Odd years happen.** Some filings swing sharply between years (for example Christ University: 38, 280 and 86
students placed). They are kept as filed, not smoothed.

**Multi-campus filings.** SRM IST files one set of numbers for all its campuses. Anna University's filing
covers its university departments. These caveats are stored in each college's `dataNote` and shown in the app.

**Locations are approximate.** For the colleges in Coimbatore, Chennai, Bengaluru and Hyderabad, coordinates mark
the campus area, accurate to roughly a kilometre. For the rest of the NIRF top 100, coordinates are the city's
location from GeoNames, spread a little apart when several colleges share a city; their `dataNote` says so. Both
are used only for distance and the map.

**Cities and towns.** `cities.csv` holds every Indian city and town of 50,000 or more people in GeoNames, plus every
college town: 1,139 places HR can search from. A town with no college nearby simply returns nothing until the radius
is widened. Same-named places in different states carry the state in brackets.

**AICTE directory (listed, not scored).** On first start `DirectoryImporter` reads AICTE's approved-institutes
feed for 2025-26 (facilities.aicte-india.org), state by state and programme by programme: 13,045 institutes after
removing duplicates and the colleges already covered by NIRF. Each row keeps the name, district, institution type
and programmes. AICTE gives a district, not coordinates, so each institute is placed at its district: by name from
GeoNames (`data/places_in.csv`, 16,367 places), or for districts not named after a town, at the headquarters in
`data/district_hq.csv`. Institutes sharing a district are spread out a little so they don't sit on one point. These
institutes publish no placement figures, so CampusMatch shows them but never gives them a score.

**NIRF rank.** `nirfRank` is the NIRF 2025 Engineering rank used for scoring. Colleges ranked in a band (101-150,
151-200) store the band's first number and show the band.

**Filings not on the NIRF site.** Mahindra University's 2025 filing is not on nirfindia.org's file server, so its row
links to the copy the university publishes on its own website.

**Left out.** IIIT Bangalore, the University of Hyderabad and the Defence Institute of Advanced Technology are
NIRF-ranked but report no 4-year B.Tech placement table, so they are not included. KPR Institute of Engineering and Technology and Sri Ramakrishna Engineering College
could not be included because their 2025 filings were not available.

## Adding more colleges

1. Find the college's NIRF filing: `https://www.nirfindia.org/nirfpdfcdn/2025/pdf/Engineering/<NIRF id>.pdf`.
   NIRF ids are listed on the ranking pages, for example
   https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html.
2. For a top-100 college, add its line to `tools/nirf_raw/engineering_top100_2025.txt` and its three rows to
   `tools/nirf_raw/placements_top100_2025.txt`. For any other college, add it to `COLLEGES` and `PLACEMENTS` in
   `tools/build_nirf_dataset.py` with its campus coordinates.
3. Run `pip install geonamescache` once, then `python3 tools/build_nirf_dataset.py`, and restart the backend. New
   colleges, cities and roles are added to an existing database on start.

## Colleges included

| State | Colleges |
|---|---|
| Tamil Nadu | Amrita Vishwa Vidyapeetham, Anna University, Coimbatore Institute of Technology, Hindustan Institute of Technology and Science, Indian Institute of Technology Madras, Kalasalingam Academy of Research and Education, Karunya Institute of Technology and Sciences, Kumaraguru College of Technology, National Institute of Technology Tiruchirappalli, PSG College of Technology, PSG Institute of Technology and Applied Research, Rajalakshmi Engineering College, SRM Institute of Science and Technology, Sathyabama Institute of Science and Technology, Saveetha Institute of Medical and Technical Sciences, Shanmugha Arts Science Technology & Research Academy, Sri Krishna College of Engineering and Technology, Sri Sivasubramaniya Nadar College of Engineering, Vel Tech Rangarajan Dr. Sagunthala R&D Institute of Science and Technology, Vellore Institute of Technology |
| Karnataka | Christ University, Indian Institute of Technology Dharwad, Jain University, M. S. Ramaiah Institute of Technology, Manipal Institute of Technology, National Institute of Technology Karnataka, Surathkal, Nitte Meenakshi Institute of Technology, PES University, R. V. College of Engineering |
| Telangana | Chaitanya Bharathi Institute of Technology, Indian Institute of Technology Hyderabad, International Institute of Information Technology Hyderabad, Jawaharlal Nehru Technological University Hyderabad, Mahindra University, National Institute of Technology Warangal, SR University, University College of Engineering, Osmania University, VNR Vignana Jyothi Institute of Engineering and Technology |
| Punjab | Chandigarh University, Chitkara University, Dr. B R Ambedkar National Institute of Technology, Jalandhar, Indian Institute of Technology Ropar, Lovely Professional University, Sant Longowal Institute of Engineering & Technology, Thapar Institute of Engineering and Technology (Deemed-to-be-university) |
| Uttar Pradesh | Aligarh Muslim University, Amity University, Indian Institute of Technology (Banaras Hindu University) Varanasi, Indian Institute of Technology Kanpur, Madan Mohan Malaviya University of Technology, Motilal Nehru National Institute of Technology, Rajiv Gandhi Institute of Petroleum Technology |
| Delhi | Delhi Technological University, Indian Institute of Technology Delhi, Indraprastha Institute of Information Technology, Jamia Millia Islamia, National Institute of Technology Delhi, Netaji Subhas University of Technology (NSUT) |
| Maharashtra | COEP Technological University, Indian Institute of Technology Bombay, Institute of Chemical Technology, Symbiosis International, Visvesvaraya National Institute of Technology, Nagpur |
| Odisha | C.V. Raman Global University, Odisha, Indian Institute of Technology Bhubaneswar, Kalinga Institute of Industrial Technology, National Institute of Technology Rourkela, Siksha `O` Anusandhan |
| Rajasthan | Banasthali Vidyapith, Birla Institute of Technology & Science -Pilani, Indian Institute of Technology Jodhpur, Malaviya National Institute of Technology, Manipal University Jaipur |
| Andhra Pradesh | AU College of Engineering (A), Indian Institute of Technology, Tirupati, Koneru Lakshmaiah Education Foundation University (K L College of Engineering), Vignan's Foundation for Science, Technology and Research |
| West Bengal | Indian Institute of Engineering Science and Technology, Shibpur, Indian Institute of Technology Kharagpur, Jadavpur University, National Institute of Technology Durgapur |
| Gujarat | Indian Institute of Technology Gandhinagar, Pandit Deendayal Energy University, Sardar Vallabhbhai National Institute of Technology |
| Jharkhand | Birla Institute of Technology, Indian Institute of Technology (Indian School of Mines), National Institute of Technology, Jamshedpur |
| Kerala | Indian Institute of Space Science and Technology, Indian Institute of Technology Palakkad, National Institute of Technology Calicut |
| Madhya Pradesh | Atal Bihari Vajpayee Indian Institute of Information Technology and Management, Indian Institute of Technology Indore, Maulana Azad National Institute of Technology |
| Uttarakhand | Graphic Era University, Indian Institute of Technology Roorkee, UPES |
| Assam | Indian Institute of Technology Guwahati, National Institute of Technology Silchar |
| Bihar | Indian Institute of Technology Patna, National Institute of Technology Patna |
| Chhattisgarh | Indian Institute of Technology Bhilai, National Institute of Technology, Raipur |
| Himachal Pradesh | Indian Institute of Technology Mandi, National Institute of Technology Hamirpur |
| Jammu and Kashmir | Indian Institute of Technology Jammu, National Institute of Technology Srinagar |
| Chandigarh | Panjab University |
| Haryana | National Institute of Technology Kurukshetra |
| Meghalaya | National Institute of Technology Meghalaya |
| Puducherry | National Institute of Technology Puducherry |
