"""The legislative bodies we cover (federal, provincial, territorial and big-city councils) and their data sources."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Legislature:
    key: str            # our internal id, also used in politician ids
    name: str           # display name
    short: str          # short display name
    level: str          # "federal" | "provincial" | "territorial" | "municipal"
    province: str | None  # None for federal bodies (members carry their own province)
    title: str          # member title (MP, MPP, MNA, MLA, MHA, Senator, Councillor)
    source: str         # "represent" | "senate" | "nunavut" | "nl_assembly"
    represent_set: str | None = None
    wikidata_position: str | None = None


LEGISLATURES: list[Legislature] = [
    Legislature("hoc", "House of Commons of Canada", "House of Commons", "federal", None, "MP",
                "represent", "house-of-commons", "Q15964890"),
    Legislature("senate", "Senate of Canada", "Senate", "federal", None, "Senator",
                "senate", None, "Q18524027"),
    Legislature("on", "Legislative Assembly of Ontario", "Ontario Legislature", "provincial", "ON", "MPP",
                "represent", "ontario-legislature", "Q3305347"),
    Legislature("qc", "Assemblée nationale du Québec", "Quebec National Assembly", "provincial", "QC", "MNA",
                "represent", "quebec-assemblee-nationale", "Q3305338"),
    Legislature("bc", "Legislative Assembly of British Columbia", "BC Legislature", "provincial", "BC", "MLA",
                "represent", "bc-legislature", "Q19004821"),
    Legislature("ab", "Legislative Assembly of Alberta", "Alberta Legislature", "provincial", "AB", "MLA",
                "represent", "alberta-legislature", "Q15964815"),
    Legislature("sk", "Legislative Assembly of Saskatchewan", "Saskatchewan Legislature", "provincial", "SK", "MLA",
                "represent", "saskatchewan-legislature", "Q18675661"),
    Legislature("mb", "Legislative Assembly of Manitoba", "Manitoba Legislature", "provincial", "MB", "MLA",
                "represent", "manitoba-legislature", "Q19007867"),
    Legislature("ns", "Nova Scotia House of Assembly", "Nova Scotia Legislature", "provincial", "NS", "MLA",
                "represent", "nova-scotia-legislature", "Q18239264"),
    Legislature("nb", "Legislative Assembly of New Brunswick", "New Brunswick Legislature", "provincial", "NB", "MLA",
                "represent", "new-brunswick-legislature", "Q18984329"),
    Legislature("pe", "Legislative Assembly of Prince Edward Island", "PEI Legislature", "provincial", "PE", "MLA",
                "represent", "pei-legislature", "Q21010685"),
    Legislature("nl", "Newfoundland and Labrador House of Assembly", "NL House of Assembly", "provincial", "NL", "MHA",
                "nl_assembly", None, "Q19403853"),
    Legislature("yt", "Legislative Assembly of Yukon", "Yukon Legislature", "territorial", "YT", "MLA",
                "represent", "yukon-legislature", "Q18608478"),
    Legislature("nt", "Legislative Assembly of the Northwest Territories", "NWT Legislature", "territorial", "NT", "MLA",
                "represent", "northwest-territories-legislature", "Q45308871"),
    Legislature("nu", "Legislative Assembly of Nunavut", "Nunavut Legislature", "territorial", "NU", "MLA",
                "nunavut", None, "Q45308607"),
]

# Big-city councils (mayor + councillors), all from the Represent API. Keys double as id prefixes.
_COUNCILS = [
    # key, Represent set, display name, province
    ("toronto", "toronto-city-council", "Toronto City Council", "ON"),
    ("montreal", "conseil-municipal-de-montreal", "Conseil municipal de Montréal", "QC"),
    ("calgary", "calgary-city-council", "Calgary City Council", "AB"),
    ("ottawa", "ottawa-city-council", "Ottawa City Council", "ON"),
    ("edmonton", "edmonton-city-council", "Edmonton City Council", "AB"),
    ("winnipeg", "winnipeg-city-council", "Winnipeg City Council", "MB"),
    ("mississauga", "mississauga-city-council", "Mississauga City Council", "ON"),
    ("vancouver", "vancouver-city-council", "Vancouver City Council", "BC"),
    ("brampton", "brampton-city-council", "Brampton City Council", "ON"),
    ("hamilton", "hamilton-city-council", "Hamilton City Council", "ON"),
    ("quebec-city", "conseil-municipal-de-quebec", "Conseil municipal de Québec", "QC"),
    ("surrey", "surrey-city-council", "Surrey City Council", "BC"),
    ("laval", "conseil-municipal-de-laval", "Conseil municipal de Laval", "QC"),
    ("halifax", "halifax-regional-council", "Halifax Regional Council", "NS"),
    ("london", "london-city-council", "London City Council", "ON"),
    ("markham", "markham-city-council", "Markham City Council", "ON"),
    ("vaughan", "vaughan-city-council", "Vaughan City Council", "ON"),
    ("gatineau", "conseil-municipal-de-gatineau", "Conseil municipal de Gatineau", "QC"),
    ("saskatoon", "saskatoon-city-council", "Saskatoon City Council", "SK"),
    ("kitchener", "kitchener-city-council", "Kitchener City Council", "ON"),
    ("windsor", "windsor-city-council", "Windsor City Council", "ON"),
    ("regina", "regina-city-council", "Regina City Council", "SK"),
]
LEGISLATURES += [Legislature(key, name, name, "municipal", prov, "Councillor", "represent", rset)
                 for key, rset, name, prov in _COUNCILS]

BY_KEY = {l.key: l for l in LEGISLATURES}
