# Builds public/listing-template.xlsx, the sheet admins fill in for Listings > Bulk upload. Run again after changing a list here.
# python scripts/make-listing-template.py   (needs openpyxl; dev only, the site just serves the file)
# Keep the lists in step with src/lib/types.ts (PROPERTY_TYPES, FEATURES, FACT_OPTIONS, LEGAL).
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

TYPES = ["Plot or land", "Flat or apartment", "Independent house", "Villa"]  # everyday names; the importer maps them
SHASTRA = ["Vastu", "Manaiyadi", "Vedic"]
AGE = ["New", "Old"]
POSSESSION = ["Ready-to-move in", "Construction completed", "Construction on-going", "Construction-to-start"]
LEGAL = ["Nil Encumbrance Certificate (EC)", "Patta / Chitta / Khata Registration", "Non-Agricultural (NA) Conversion Order",
         "Occupancy Certificate (OC)", "Completion Certificate (CC)", "DTCP Approval", "RERA Approval", "Yet-to-be-verified"]
LAND = ["Housing site", "Agri land", "Commercial land", "Industrial land"]
HOME = ["Gated community", "Children's park", "Swimming pool", "Gym / sports hall", "Community hall", "Street light",
        "Convenience store", "24×7 RO water", "24×7 security", "Power backup"]
HOUSE = ["Garden", "Swimming pool", "24×7 RO water", "24×7 security", "Power backup"]

# column, required, what to write
COLS = [
    ("Title", True, "Short name buyers see. For flats and villas, start with the bedrooms, e.g. 3 BHK apartment, Anna Nagar: buyers filter by it."),
    ("Property type", True, "Pick from the list: " + ", ".join(TYPES) + "."),
    ("City", True, "e.g. Chennai."),
    ("State", True, "e.g. Tamil Nadu."),
    ("Locality", False, "Area or neighbourhood, e.g. Anna Nagar."),
    ("Address", True, "Full address, at least a door number and street. Only the company sees it."),
    ("Map link", False, "A Google Maps link to the property."),
    ("Area (sq ft)", False, "Numbers only, e.g. 1450."),
    ("Land type or amenities", False, "Several allowed, separated by commas. Plots: " + ", ".join(LAND) + ". Flats and villas: " + ", ".join(HOME) + ". Houses: " + ", ".join(HOUSE) + "."),
    ("Shastra", False, "Pick from the list."),
    ("Property age", False, "Pick from the list. Not for plots."),
    ("Possession status", False, "Pick from the list. Not for plots."),
    ("Legal documents", False, "Pick from the list. Plots: EC, Patta / Chitta / Khata or NA order. Buildings: OC, CC, DTCP, RERA or Yet-to-be-verified."),
    ("Description", False, "A few lines about the property."),
    ("Starting price (₹)", False, "Numbers only, e.g. 9800000. Can be left empty; set it when you review the draft."),
    ("Bid step (₹)", False, "How much each bid goes up by, e.g. 50000."),
    ("EMD (₹)", False, "Earnest money to bid. Leave empty for 10% of the starting price."),
    ("Auction starts", False, "Date and time, e.g. 05-11-2026 10:00."),
    ("Auction ends", False, "Date and time, e.g. 07-11-2026 17:00."),
    ("Inspection", False, "When buyers can visit, e.g. Sat and Sun, 10 am to 4 pm."),
    ("Photo links", False, "Up to 10 links to photos (jpg, png or webp), separated by commas or new lines. Google Drive links must be shared as 'Anyone with the link'."),
]
EXAMPLE = ["3 BHK apartment, Anna Nagar", "Flat or apartment", "Chennai", "Tamil Nadu", "Anna Nagar", "Flat 4B, 2nd Avenue, Anna Nagar, Chennai 600040",
           "https://maps.google.com/?q=Anna+Nagar+Chennai", 1450, "Gated community, Power backup, 24×7 security", "Vastu", "New",
           "Ready-to-move in", "RERA Approval", "Corner flat with a balcony, close to the metro.", 9800000, 50000, "", "05-11-2026 10:00",
           "07-11-2026 17:00", "Sat and Sun, 10 am to 4 pm", "https://example.com/photo1.jpg, https://example.com/photo2.jpg"]

wb = Workbook()
ws = wb.active
ws.title = "Properties"
head = PatternFill("solid", fgColor="0B6E4F")
for i, (name, req, _) in enumerate(COLS, 1):
    c = ws.cell(row=1, column=i, value=name + (" *" if req else ""))
    c.font, c.fill, c.alignment = Font(bold=True, color="FFFFFF"), head, Alignment(wrap_text=True, vertical="center")
    ws.column_dimensions[c.column_letter].width = 40 if name in ("Title", "Address", "Description", "Land type or amenities", "Photo links", "Legal documents") else 18
ws.row_dimensions[1].height = 32
ws.freeze_panes = "B2"
for i, v in enumerate(EXAMPLE, 1):
    c = ws.cell(row=2, column=i, value=v)
    c.font = Font(italic=True, color="666666")

# lists live on a hidden sheet, so dropdowns can hold more than Excel's 255-character inline limit
lists = wb.create_sheet("Lists")
for col, (key, vals) in enumerate([("Property type", TYPES), ("Shastra", SHASTRA), ("Property age", AGE),
                                   ("Possession status", POSSESSION), ("Legal documents", LEGAL)], 1):
    lists.cell(row=1, column=col, value=key)
    for r, v in enumerate(vals, 2):
        lists.cell(row=r, column=col, value=v)
    letter = lists.cell(row=1, column=col).column_letter
    target = [n for n, _, _ in COLS].index(key) + 1
    dv = DataValidation(type="list", formula1=f"=Lists!${letter}$2:${letter}${len(vals) + 1}", allow_blank=True,
                        showErrorMessage=True, errorTitle="Pick from the list", error=f"Choose one of the {key.lower()} options.")
    ws.add_data_validation(dv)
    tl = ws.cell(row=1, column=target).column_letter
    dv.add(f"{tl}2:{tl}201")
lists.sheet_state = "hidden"

help_ = wb.create_sheet("How to fill this in")
help_.column_dimensions["A"].width = 26
help_.column_dimensions["B"].width = 12
help_.column_dimensions["C"].width = 110
for r, line in enumerate([
    "One row per property, up to 200 rows. Row 2 is an example: replace it or delete it.",
    "Columns marked * are needed. Everything else can be added later, when you review the draft. Prices and times you fill in are kept on the draft.",
    "Every row becomes a draft. Nothing goes live until you open the draft, check it and press Publish.",
    "If a photo link cannot be downloaded, the draft is still made and marked 'Needs photos'.",
    "",
], 1):
    help_.cell(row=r, column=1, value=line).font = Font(bold=r <= 3)
start = 6
for i, h in enumerate(["Column", "Needed", "What to write"]):
    c = help_.cell(row=start, column=i + 1, value=h)
    c.font, c.fill = Font(bold=True, color="FFFFFF"), head
for r, (name, req, note) in enumerate(COLS, start + 1):
    help_.cell(row=r, column=1, value=name)
    help_.cell(row=r, column=2, value="Yes" if req else "")
    help_.cell(row=r, column=3, value=note).alignment = Alignment(wrap_text=True, vertical="top")

wb.save("public/listing-template.xlsx")
print("public/listing-template.xlsx written")
