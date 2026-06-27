"""Static metadata for the NSE stock universe.

Single source of truth for company names + sectors used by the autocomplete
search and the market screener. Keys are bare NSE symbols (no ``.NS`` suffix —
that's added at the yfinance call site). ``market_cap`` is a coarse tier
(mega / large / mid) used only for display/sorting hints.

This is a curated ~230-name universe spanning the Nifty 50, Next 50 and major
mid-caps — broad enough to power the dashboard scan and cover almost anything a
retail user will search. Extend freely; everything downstream is data-driven.
"""

from __future__ import annotations

STOCK_METADATA: dict[str, dict[str, str]] = {
    # ---- IT ----
    "TCS": {"name": "Tata Consultancy Services", "sector": "IT", "market_cap": "mega"},
    "INFY": {"name": "Infosys", "sector": "IT", "market_cap": "mega"},
    "HCLTECH": {"name": "HCL Technologies", "sector": "IT", "market_cap": "large"},
    "WIPRO": {"name": "Wipro", "sector": "IT", "market_cap": "large"},
    "TECHM": {"name": "Tech Mahindra", "sector": "IT", "market_cap": "large"},
    "LTIM": {"name": "LTIMindtree", "sector": "IT", "market_cap": "large"},
    "PERSISTENT": {"name": "Persistent Systems", "sector": "IT", "market_cap": "large"},
    "COFORGE": {"name": "Coforge", "sector": "IT", "market_cap": "large"},
    "MPHASIS": {"name": "Mphasis", "sector": "IT", "market_cap": "mid"},
    "LTTS": {"name": "L&T Technology Services", "sector": "IT", "market_cap": "mid"},
    "OFSS": {"name": "Oracle Financial Services", "sector": "IT", "market_cap": "mid"},
    "TATAELXSI": {"name": "Tata Elxsi", "sector": "IT", "market_cap": "mid"},
    "KPITTECH": {"name": "KPIT Technologies", "sector": "IT", "market_cap": "mid"},

    # ---- Banks ----
    "HDFCBANK": {"name": "HDFC Bank", "sector": "Banking", "market_cap": "mega"},
    "ICICIBANK": {"name": "ICICI Bank", "sector": "Banking", "market_cap": "mega"},
    "SBIN": {"name": "State Bank of India", "sector": "Banking", "market_cap": "mega"},
    "KOTAKBANK": {"name": "Kotak Mahindra Bank", "sector": "Banking", "market_cap": "large"},
    "AXISBANK": {"name": "Axis Bank", "sector": "Banking", "market_cap": "large"},
    "INDUSINDBK": {"name": "IndusInd Bank", "sector": "Banking", "market_cap": "large"},
    "BANKBARODA": {"name": "Bank of Baroda", "sector": "Banking", "market_cap": "large"},
    "PNB": {"name": "Punjab National Bank", "sector": "Banking", "market_cap": "large"},
    "CANBK": {"name": "Canara Bank", "sector": "Banking", "market_cap": "large"},
    "IDFCFIRSTB": {"name": "IDFC First Bank", "sector": "Banking", "market_cap": "mid"},
    "FEDERALBNK": {"name": "Federal Bank", "sector": "Banking", "market_cap": "mid"},
    "AUBANK": {"name": "AU Small Finance Bank", "sector": "Banking", "market_cap": "mid"},
    "BANDHANBNK": {"name": "Bandhan Bank", "sector": "Banking", "market_cap": "mid"},
    "INDIANB": {"name": "Indian Bank", "sector": "Banking", "market_cap": "mid"},
    "UNIONBANK": {"name": "Union Bank of India", "sector": "Banking", "market_cap": "mid"},

    # ---- Financial Services / NBFC / Insurance ----
    "BAJFINANCE": {"name": "Bajaj Finance", "sector": "Finance", "market_cap": "mega"},
    "BAJAJFINSV": {"name": "Bajaj Finserv", "sector": "Finance", "market_cap": "large"},
    "JIOFIN": {"name": "Jio Financial Services", "sector": "Finance", "market_cap": "large"},
    "CHOLAFIN": {"name": "Cholamandalam Investment", "sector": "Finance", "market_cap": "large"},
    "SHRIRAMFIN": {"name": "Shriram Finance", "sector": "Finance", "market_cap": "large"},
    "MUTHOOTFIN": {"name": "Muthoot Finance", "sector": "Finance", "market_cap": "mid"},
    "SBICARD": {"name": "SBI Cards & Payment", "sector": "Finance", "market_cap": "mid"},
    "HDFCAMC": {"name": "HDFC Asset Management", "sector": "Finance", "market_cap": "mid"},
    "PFC": {"name": "Power Finance Corporation", "sector": "Finance", "market_cap": "large"},
    "RECLTD": {"name": "REC Limited", "sector": "Finance", "market_cap": "large"},
    "IRFC": {"name": "Indian Railway Finance Corp", "sector": "Finance", "market_cap": "large"},
    "LICHSGFIN": {"name": "LIC Housing Finance", "sector": "Finance", "market_cap": "mid"},
    "SBILIFE": {"name": "SBI Life Insurance", "sector": "Insurance", "market_cap": "large"},
    "HDFCLIFE": {"name": "HDFC Life Insurance", "sector": "Insurance", "market_cap": "large"},
    "ICICIPRULI": {"name": "ICICI Prudential Life", "sector": "Insurance", "market_cap": "mid"},
    "ICICIGI": {"name": "ICICI Lombard General", "sector": "Insurance", "market_cap": "mid"},
    "LICI": {"name": "Life Insurance Corp of India", "sector": "Insurance", "market_cap": "mega"},

    # ---- Auto ----
    "MARUTI": {"name": "Maruti Suzuki India", "sector": "Auto", "market_cap": "mega"},
    "TATAMOTORS": {"name": "Tata Motors", "sector": "Auto", "market_cap": "large"},
    "M&M": {"name": "Mahindra & Mahindra", "sector": "Auto", "market_cap": "mega"},
    "BAJAJ-AUTO": {"name": "Bajaj Auto", "sector": "Auto", "market_cap": "large"},
    "EICHERMOT": {"name": "Eicher Motors", "sector": "Auto", "market_cap": "large"},
    "HEROMOTOCO": {"name": "Hero MotoCorp", "sector": "Auto", "market_cap": "large"},
    "TVSMOTOR": {"name": "TVS Motor Company", "sector": "Auto", "market_cap": "large"},
    "ASHOKLEY": {"name": "Ashok Leyland", "sector": "Auto", "market_cap": "mid"},
    "BOSCHLTD": {"name": "Bosch", "sector": "Auto", "market_cap": "large"},
    "MOTHERSON": {"name": "Samvardhana Motherson", "sector": "Auto", "market_cap": "large"},
    "BALKRISIND": {"name": "Balkrishna Industries", "sector": "Auto", "market_cap": "mid"},
    "MRF": {"name": "MRF", "sector": "Auto", "market_cap": "mid"},
    "TIINDIA": {"name": "Tube Investments of India", "sector": "Auto", "market_cap": "mid"},
    "BHARATFORG": {"name": "Bharat Forge", "sector": "Auto", "market_cap": "mid"},

    # ---- Pharma / Healthcare ----
    "SUNPHARMA": {"name": "Sun Pharmaceutical", "sector": "Pharma", "market_cap": "mega"},
    "DRREDDY": {"name": "Dr. Reddy's Laboratories", "sector": "Pharma", "market_cap": "large"},
    "CIPLA": {"name": "Cipla", "sector": "Pharma", "market_cap": "large"},
    "DIVISLAB": {"name": "Divi's Laboratories", "sector": "Pharma", "market_cap": "large"},
    "APOLLOHOSP": {"name": "Apollo Hospitals", "sector": "Healthcare", "market_cap": "large"},
    "LUPIN": {"name": "Lupin", "sector": "Pharma", "market_cap": "large"},
    "AUROPHARMA": {"name": "Aurobindo Pharma", "sector": "Pharma", "market_cap": "large"},
    "BIOCON": {"name": "Biocon", "sector": "Pharma", "market_cap": "mid"},
    "TORNTPHARM": {"name": "Torrent Pharmaceuticals", "sector": "Pharma", "market_cap": "large"},
    "ALKEM": {"name": "Alkem Laboratories", "sector": "Pharma", "market_cap": "mid"},
    "ZYDUSLIFE": {"name": "Zydus Lifesciences", "sector": "Pharma", "market_cap": "large"},
    "MAXHEALTH": {"name": "Max Healthcare Institute", "sector": "Healthcare", "market_cap": "large"},
    "FORTIS": {"name": "Fortis Healthcare", "sector": "Healthcare", "market_cap": "mid"},
    "MANKIND": {"name": "Mankind Pharma", "sector": "Pharma", "market_cap": "large"},
    "LAURUSLABS": {"name": "Laurus Labs", "sector": "Pharma", "market_cap": "mid"},

    # ---- FMCG / Consumer Staples ----
    "HINDUNILVR": {"name": "Hindustan Unilever", "sector": "FMCG", "market_cap": "mega"},
    "ITC": {"name": "ITC", "sector": "FMCG", "market_cap": "mega"},
    "NESTLEIND": {"name": "Nestle India", "sector": "FMCG", "market_cap": "large"},
    "BRITANNIA": {"name": "Britannia Industries", "sector": "FMCG", "market_cap": "large"},
    "DABUR": {"name": "Dabur India", "sector": "FMCG", "market_cap": "large"},
    "MARICO": {"name": "Marico", "sector": "FMCG", "market_cap": "large"},
    "GODREJCP": {"name": "Godrej Consumer Products", "sector": "FMCG", "market_cap": "large"},
    "COLPAL": {"name": "Colgate-Palmolive India", "sector": "FMCG", "market_cap": "large"},
    "VBL": {"name": "Varun Beverages", "sector": "FMCG", "market_cap": "large"},
    "TATACONSUM": {"name": "Tata Consumer Products", "sector": "FMCG", "market_cap": "large"},
    "UBL": {"name": "United Breweries", "sector": "FMCG", "market_cap": "mid"},
    "PGHH": {"name": "Procter & Gamble Hygiene", "sector": "FMCG", "market_cap": "mid"},
    "RADICO": {"name": "Radico Khaitan", "sector": "FMCG", "market_cap": "mid"},

    # ---- Energy / Oil & Gas / Power ----
    "RELIANCE": {"name": "Reliance Industries", "sector": "Oil & Gas", "market_cap": "mega"},
    "ONGC": {"name": "Oil & Natural Gas Corp", "sector": "Oil & Gas", "market_cap": "large"},
    "NTPC": {"name": "NTPC", "sector": "Power", "market_cap": "mega"},
    "POWERGRID": {"name": "Power Grid Corporation", "sector": "Power", "market_cap": "large"},
    "COALINDIA": {"name": "Coal India", "sector": "Mining", "market_cap": "large"},
    "IOC": {"name": "Indian Oil Corporation", "sector": "Oil & Gas", "market_cap": "large"},
    "BPCL": {"name": "Bharat Petroleum", "sector": "Oil & Gas", "market_cap": "large"},
    "GAIL": {"name": "GAIL India", "sector": "Oil & Gas", "market_cap": "large"},
    "ADANIGREEN": {"name": "Adani Green Energy", "sector": "Power", "market_cap": "large"},
    "ADANIENSOL": {"name": "Adani Energy Solutions", "sector": "Power", "market_cap": "large"},
    "TATAPOWER": {"name": "Tata Power", "sector": "Power", "market_cap": "large"},
    "ADANIPOWER": {"name": "Adani Power", "sector": "Power", "market_cap": "large"},
    "NHPC": {"name": "NHPC", "sector": "Power", "market_cap": "mid"},
    "JSWENERGY": {"name": "JSW Energy", "sector": "Power", "market_cap": "large"},
    "IGL": {"name": "Indraprastha Gas", "sector": "Oil & Gas", "market_cap": "mid"},
    "PETRONET": {"name": "Petronet LNG", "sector": "Oil & Gas", "market_cap": "mid"},
    "TORNTPOWER": {"name": "Torrent Power", "sector": "Power", "market_cap": "mid"},

    # ---- Metals & Mining ----
    "TATASTEEL": {"name": "Tata Steel", "sector": "Metals", "market_cap": "large"},
    "JSWSTEEL": {"name": "JSW Steel", "sector": "Metals", "market_cap": "large"},
    "HINDALCO": {"name": "Hindalco Industries", "sector": "Metals", "market_cap": "large"},
    "VEDL": {"name": "Vedanta", "sector": "Metals", "market_cap": "large"},
    "JINDALSTEL": {"name": "Jindal Steel & Power", "sector": "Metals", "market_cap": "large"},
    "SAIL": {"name": "Steel Authority of India", "sector": "Metals", "market_cap": "mid"},
    "NMDC": {"name": "NMDC", "sector": "Mining", "market_cap": "mid"},
    "NATIONALUM": {"name": "National Aluminium", "sector": "Metals", "market_cap": "mid"},
    "HINDZINC": {"name": "Hindustan Zinc", "sector": "Metals", "market_cap": "large"},
    "APLAPOLLO": {"name": "APL Apollo Tubes", "sector": "Metals", "market_cap": "mid"},
    "JSL": {"name": "Jindal Stainless", "sector": "Metals", "market_cap": "mid"},

    # ---- Cement ----
    "ULTRACEMCO": {"name": "UltraTech Cement", "sector": "Cement", "market_cap": "large"},
    "GRASIM": {"name": "Grasim Industries", "sector": "Cement", "market_cap": "large"},
    "SHREECEM": {"name": "Shree Cement", "sector": "Cement", "market_cap": "mid"},
    "AMBUJACEM": {"name": "Ambuja Cements", "sector": "Cement", "market_cap": "large"},
    "ACC": {"name": "ACC", "sector": "Cement", "market_cap": "mid"},
    "DALBHARAT": {"name": "Dalmia Bharat", "sector": "Cement", "market_cap": "mid"},
    "JKCEMENT": {"name": "JK Cement", "sector": "Cement", "market_cap": "mid"},

    # ---- Capital Goods / Infra / Defence ----
    "LT": {"name": "Larsen & Toubro", "sector": "Infrastructure", "market_cap": "mega"},
    "SIEMENS": {"name": "Siemens", "sector": "Capital Goods", "market_cap": "large"},
    "ABB": {"name": "ABB India", "sector": "Capital Goods", "market_cap": "large"},
    "BHEL": {"name": "Bharat Heavy Electricals", "sector": "Capital Goods", "market_cap": "mid"},
    "BEL": {"name": "Bharat Electronics", "sector": "Defence", "market_cap": "large"},
    "HAL": {"name": "Hindustan Aeronautics", "sector": "Defence", "market_cap": "large"},
    "CUMMINSIND": {"name": "Cummins India", "sector": "Capital Goods", "market_cap": "mid"},
    "THERMAX": {"name": "Thermax", "sector": "Capital Goods", "market_cap": "mid"},
    "POLYCAB": {"name": "Polycab India", "sector": "Capital Goods", "market_cap": "large"},
    "HAVELLS": {"name": "Havells India", "sector": "Consumer Durables", "market_cap": "large"},
    "KEI": {"name": "KEI Industries", "sector": "Capital Goods", "market_cap": "mid"},
    "SUPREMEIND": {"name": "Supreme Industries", "sector": "Capital Goods", "market_cap": "mid"},
    "DIXON": {"name": "Dixon Technologies", "sector": "Consumer Durables", "market_cap": "large"},
    "MAZDOCK": {"name": "Mazagon Dock Shipbuilders", "sector": "Defence", "market_cap": "mid"},
    "BDL": {"name": "Bharat Dynamics", "sector": "Defence", "market_cap": "mid"},
    "RVNL": {"name": "Rail Vikas Nigam", "sector": "Infrastructure", "market_cap": "mid"},
    "IRCON": {"name": "Ircon International", "sector": "Infrastructure", "market_cap": "mid"},
    "CONCOR": {"name": "Container Corp of India", "sector": "Logistics", "market_cap": "mid"},

    # ---- Telecom ----
    "BHARTIARTL": {"name": "Bharti Airtel", "sector": "Telecom", "market_cap": "mega"},
    "IDEA": {"name": "Vodafone Idea", "sector": "Telecom", "market_cap": "mid"},
    "INDUSTOWER": {"name": "Indus Towers", "sector": "Telecom", "market_cap": "mid"},
    "TATACOMM": {"name": "Tata Communications", "sector": "Telecom", "market_cap": "mid"},

    # ---- Consumer / Retail / Discretionary ----
    "DMART": {"name": "Avenue Supermarts", "sector": "Retail", "market_cap": "large"},
    "TRENT": {"name": "Trent", "sector": "Retail", "market_cap": "large"},
    "TITAN": {"name": "Titan Company", "sector": "Consumer Durables", "market_cap": "large"},
    "ASIANPAINT": {"name": "Asian Paints", "sector": "Consumer Durables", "market_cap": "large"},
    "BERGEPAINT": {"name": "Berger Paints India", "sector": "Consumer Durables", "market_cap": "mid"},
    "PIDILITIND": {"name": "Pidilite Industries", "sector": "Chemicals", "market_cap": "large"},
    "VOLTAS": {"name": "Voltas", "sector": "Consumer Durables", "market_cap": "mid"},
    "BLUESTARCO": {"name": "Blue Star", "sector": "Consumer Durables", "market_cap": "mid"},
    "CROMPTON": {"name": "Crompton Greaves Consumer", "sector": "Consumer Durables", "market_cap": "mid"},
    "PAGEIND": {"name": "Page Industries", "sector": "Textiles", "market_cap": "mid"},
    "BATAINDIA": {"name": "Bata India", "sector": "Consumer Durables", "market_cap": "mid"},
    "JUBLFOOD": {"name": "Jubilant FoodWorks", "sector": "Retail", "market_cap": "mid"},
    "INDHOTEL": {"name": "Indian Hotels Company", "sector": "Hospitality", "market_cap": "large"},

    # ---- New-age / Internet ----
    "ZOMATO": {"name": "Eternal (Zomato)", "sector": "Internet", "market_cap": "large"},
    "PAYTM": {"name": "One97 Communications (Paytm)", "sector": "Internet", "market_cap": "mid"},
    "NYKAA": {"name": "FSN E-Commerce (Nykaa)", "sector": "Internet", "market_cap": "mid"},
    "POLICYBZR": {"name": "PB Fintech (Policybazaar)", "sector": "Internet", "market_cap": "large"},
    "IRCTC": {"name": "Indian Railway Catering (IRCTC)", "sector": "Internet", "market_cap": "mid"},

    # ---- Chemicals ----
    "PIIND": {"name": "PI Industries", "sector": "Chemicals", "market_cap": "mid"},
    "SRF": {"name": "SRF", "sector": "Chemicals", "market_cap": "large"},
    "DEEPAKNTR": {"name": "Deepak Nitrite", "sector": "Chemicals", "market_cap": "mid"},
    "AARTIIND": {"name": "Aarti Industries", "sector": "Chemicals", "market_cap": "mid"},
    "NAVINFLUOR": {"name": "Navin Fluorine International", "sector": "Chemicals", "market_cap": "mid"},
    "TATACHEM": {"name": "Tata Chemicals", "sector": "Chemicals", "market_cap": "mid"},
    "UPL": {"name": "UPL", "sector": "Chemicals", "market_cap": "large"},
    "COROMANDEL": {"name": "Coromandel International", "sector": "Chemicals", "market_cap": "mid"},
    "SOLARINDS": {"name": "Solar Industries India", "sector": "Chemicals", "market_cap": "large"},

    # ---- Realty ----
    "DLF": {"name": "DLF", "sector": "Realty", "market_cap": "large"},
    "GODREJPROP": {"name": "Godrej Properties", "sector": "Realty", "market_cap": "large"},
    "OBEROIRLTY": {"name": "Oberoi Realty", "sector": "Realty", "market_cap": "mid"},
    "PRESTIGE": {"name": "Prestige Estates Projects", "sector": "Realty", "market_cap": "mid"},
    "PHOENIXLTD": {"name": "Phoenix Mills", "sector": "Realty", "market_cap": "mid"},
    "LODHA": {"name": "Macrotech Developers (Lodha)", "sector": "Realty", "market_cap": "large"},

    # ---- Diversified / Conglomerate / Ports / Aviation ----
    "ADANIENT": {"name": "Adani Enterprises", "sector": "Diversified", "market_cap": "large"},
    "ADANIPORTS": {"name": "Adani Ports & SEZ", "sector": "Logistics", "market_cap": "large"},
    "BAJAJHLDNG": {"name": "Bajaj Holdings & Investment", "sector": "Finance", "market_cap": "large"},
    "INDIGO": {"name": "InterGlobe Aviation (IndiGo)", "sector": "Aviation", "market_cap": "large"},

    # ---- Media ----
    "ZEEL": {"name": "Zee Entertainment", "sector": "Media", "market_cap": "mid"},
    "SUNTV": {"name": "Sun TV Network", "sector": "Media", "market_cap": "mid"},
    "PVRINOX": {"name": "PVR INOX", "sector": "Media", "market_cap": "mid"},
}


import json
import os
from functools import lru_cache


@lru_cache(maxsize=1)
def _full_universe() -> dict[str, dict]:
    """All ~2300 NSE-listed companies (from data/nse_equity.json), curated
    metadata merged in. Falls back to just the curated set if the file is absent."""
    path = os.path.join(os.path.dirname(__file__), "nse_equity.json")
    try:
        with open(path) as f:
            uni = json.load(f)
    except Exception:
        uni = {}
    for sym, meta in STOCK_METADATA.items():
        uni[sym] = {**uni.get(sym, {}), **meta}
    return uni


def universe_size() -> int:
    return len(_full_universe())


def search_metadata(query: str, limit: int = 10) -> list[dict]:
    """Search the FULL NSE universe by ticker prefix or company-name substring.

    Ranking: curated/liquid names (those with a sector tag) surface first, then
    prefix matches, then substring matches — so 'reli' → RELIANCE before obscure
    micro-caps.
    """
    q = (query or "").strip().upper()
    if not q:
        return []
    uni = _full_universe()
    prefix, contains = [], []
    for ticker, meta in uni.items():
        name_u = (meta.get("name") or "").upper()
        rec = {"ticker": ticker, "name": meta.get("name", ticker), "sector": meta.get("sector", "")}
        if ticker.startswith(q) or name_u.startswith(q):
            prefix.append(rec)
        elif q in ticker or q in name_u:
            contains.append(rec)
    # liquid (sector-tagged) names first within each bucket
    prefix.sort(key=lambda r: (r["sector"] == "", len(r["ticker"])))
    contains.sort(key=lambda r: (r["sector"] == "", len(r["ticker"])))
    return (prefix + contains)[:limit]
