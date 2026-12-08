/*
 * AutoFinder InventoryQuote — vehicle picker data (used vehicles, US market).
 *
 * Format:  "Make": "Model:years|Model:years|..."
 *   years  "2013-2018"        built 2013 through 2018
 *          "2021-"            2021 through the current model year
 *          "2004-2012,2015-"  two production runs
 *          (omitted)          every year from IQ_CONFIG.minYear onward
 *
 * IMPORTANT FOR DEV: make and model strings are sent to the DT API exactly as
 * written here. If DT's inventory catalog names a model differently
 * (e.g. "Silverado 1500" vs "Silverado"), change it here. Ideally replace this
 * file with an export from the same catalog the AutoFinder marketplace uses.
 */
window.IQ_VEHICLES = {
  popular: ['Chevrolet', 'Ford', 'GMC', 'Honda', 'Hyundai', 'Jeep', 'Kia', 'Nissan', 'Ram', 'Subaru', 'Toyota', 'Volkswagen'],
  makes: {
    'Acura': 'ADX:2025-|ILX:2013-2022|Integra:2023-|MDX|NSX:2017-2022|RDX:2007-|RLX:2014-2020|TL:-2014|TLX:2015-|TSX:-2014|ZDX:2010-2013,2024-',
    'Alfa Romeo': '4C:2015-2020|Giulia:2017-|Stelvio:2018-|Tonale:2024-',
    'Audi': 'A3:2006-|A4|A5:2008-|A6|A7:2012-|A8|e-tron:2019-2023|e-tron GT:2022-|Q3:2015-|Q4 e-tron:2022-|Q5:2009-|Q7:2007-|Q8:2019-|Q8 e-tron:2024-|R8:2008-2023|S3:2015-|S4|S5:2008-|SQ5:2014-|TT:-2023',
    'BMW': '1 Series:2008-2013|2 Series:2014-|3 Series|4 Series:2014-|5 Series|6 Series:-2019|7 Series|8 Series:2019-|i3:2014-2021|i4:2022-|i5:2024-|i7:2023-|iX:2022-|M3|M4:2015-|M5|X1:2013-|X2:2018-|X3|X4:2015-|X5|X6:2008-|X7:2019-|Z4:-2016,2019-',
    'Buick': 'Cascada:2016-2019|Enclave:2008-|Encore:2013-2022|Encore GX:2020-|Envision:2016-|Envista:2024-|LaCrosse:-2019|Lucerne:2006-2011|Regal:2011-2020|Verano:2012-2017',
    'Cadillac': 'ATS:2013-2019|CT4:2020-|CT5:2020-|CT6:2016-2020|CTS:-2019|DTS:2006-2011|Escalade|Escalade ESV|Escalade IQ:2025-|LYRIQ:2023-|OPTIQ:2025-|SRX:-2016|VISTIQ:2026-|XT4:2019-|XT5:2017-|XT6:2020-|XTS:2013-2019',
    'Chevrolet': 'Avalanche:-2013|Aveo:-2011|Blazer:2019-|Blazer EV:2024-|Bolt EUV:2022-2023|Bolt EV:2017-2023|Camaro:2010-2024|Cobalt:-2010|Colorado:-2012,2015-|Corvette|Cruze:2011-2019|Equinox|Equinox EV:2024-|Express|HHR:2006-2011|Impala:-2020|Malibu:-2025|Silverado 1500|Silverado 2500HD|Silverado 3500HD|Silverado EV:2024-|Sonic:2012-2020|Spark:2013-2022|Suburban|Tahoe|Trailblazer:-2009,2021-|Traverse:2009-|Trax:2015-2022,2024-|Volt:2011-2019',
    'Chrysler': '200:2011-2017|300:-2023|Pacifica:-2008,2017-|PT Cruiser:-2010|Sebring:-2010|Town & Country:-2016|Voyager:2020-2022',
    'Dodge': 'Avenger:2008-2014|Caliber:2007-2012|Challenger:2008-2023|Charger:2006-|Dart:2013-2016|Durango:-2009,2011-|Grand Caravan:-2020|Hornet:2023-2025|Journey:2009-2020|Nitro:2007-2012|Ram 1500:-2010',
    'FIAT': '124 Spider:2017-2020|500:2012-2019,2024-|500L:2014-2020|500X:2016-2023',
    'Ford': 'Bronco:2021-|Bronco Sport:2021-|C-Max:2013-2018|EcoSport:2018-2022|Edge:2007-2024|Escape|Expedition|Explorer|F-150|F-150 Lightning:2022-|F-250 Super Duty|F-350 Super Duty|Fiesta:2011-2019|Flex:2009-2019|Focus:-2018|Fusion:2006-2020|Maverick:2022-|Mustang|Mustang Mach-E:2021-|Ranger:-2011,2019-|Taurus:-2019|Transit:2015-|Transit Connect:2010-2023',
    'Genesis': 'G70:2019-|G80:2017-|G90:2017-|GV60:2023-|GV70:2022-|GV80:2021-',
    'GMC': 'Acadia:2007-|Canyon:-2012,2015-|Envoy:-2009|HUMMER EV:2022-|Savana|Sierra 1500|Sierra 2500HD|Sierra 3500HD|Sierra EV:2024-|Terrain:2010-|Yukon|Yukon XL',
    'Honda': 'Accord|Civic|Clarity:2017-2021|CR-V|CR-Z:2011-2016|Crosstour:2010-2015|Element:-2011|Fit:2007-2020|HR-V:2016-|Insight:2010-2014,2019-2022|Odyssey|Passport:2019-|Pilot|Prologue:2024-|Ridgeline:2006-2014,2017-',
    'Hyundai': 'Accent:-2022|Azera:2006-2017|Elantra|Genesis:2009-2016|Ioniq:2017-2022|IONIQ 5:2022-|IONIQ 6:2023-|IONIQ 9:2026-|Kona:2018-|Palisade:2020-|Santa Cruz:2022-|Santa Fe|Sonata|Tucson|Veloster:2012-2022|Venue:2020-|Veracruz:2007-2012',
    'INFINITI': 'EX35:2008-2012|FX35:-2012|G35:-2008|G37:2008-2013|JX35:2013-2013|Q50:2014-2024|Q60:2014-2022|Q70:2014-2019|QX30:2017-2019|QX50:2014-2025|QX55:2022-2025|QX56:-2013|QX60:2014-|QX70:2014-2017|QX80:2014-',
    'Jaguar': 'E-PACE:2018-2024|F-PACE:2017-|F-TYPE:2014-2024|I-PACE:2019-2024|XE:2017-2020|XF:2009-2024|XJ:-2019',
    'Jeep': 'Cherokee:2014-2023,2026-|Commander:2006-2010|Compass:2007-|Gladiator:2020-|Grand Cherokee|Grand Cherokee L:2021-|Grand Wagoneer:2022-|Liberty:-2012|Patriot:2007-2017|Renegade:2015-2023|Wagoneer:2022-|Wagoneer S:2024-|Wrangler',
    'Kia': 'Cadenza:2014-2020|Carnival:2022-|EV6:2022-|EV9:2024-|Forte:2010-2024|K4:2025-|K5:2021-|Niro:2017-|Optima:-2020|Rio:-2023|Sedona:-2021|Seltos:2021-|Sorento|Soul:2010-2025|Sportage|Stinger:2018-2023|Telluride:2020-',
    'Land Rover': 'Defender:2020-|Discovery:2017-|Discovery Sport:2015-|LR2:2008-2015|LR4:2010-2016|Range Rover|Range Rover Evoque:2012-|Range Rover Sport:2006-|Range Rover Velar:2018-',
    'Lexus': 'CT:2011-2017|ES|GS:-2020|GX|IS|LC:2018-|LS|LX|NX:2015-|RC:2015-|RX|RZ:2023-|TX:2024-|UX:2019-',
    'Lincoln': 'Aviator:2020-|Continental:2017-2020|Corsair:2020-|MKC:2015-2019|MKS:2009-2016|MKT:2010-2019|MKX:2007-2018|MKZ:2007-2020|Nautilus:2019-|Navigator|Town Car:-2011',
    'Lucid': 'Air:2022-|Gravity:2025-',
    'Maserati': 'Ghibli:2014-2024|Grecale:2023-|Levante:2017-2024|Quattroporte',
    'Mazda': 'CX-3:2016-2021|CX-30:2020-|CX-5:2013-|CX-50:2023-|CX-7:2007-2012|CX-70:2025-|CX-9:2007-2023|CX-90:2024-|Mazda2:2011-2014|Mazda3|Mazda5:2006-2015|Mazda6:-2021|MX-5 Miata|Tribute:-2011',
    'Mercedes-Benz': 'A-Class:2019-2022|AMG GT:2016-|C-Class|CLA:2014-|CLS:2006-2023|E-Class|EQB:2022-|EQE:2023-|EQS:2022-|G-Class|GL-Class:2007-2016|GLA:2015-|GLB:2020-|GLC:2016-|GLE:2016-|GLK:2010-2015|GLS:2017-|M-Class:-2015|Metris:2016-2023|S-Class|SL|Sprinter:2010-',
    'Mercury': 'Grand Marquis:-2011|Mariner:-2011|Milan:2006-2011',
    'MINI': 'Clubman:2008-2024|Cooper|Countryman:2011-',
    'Mitsubishi': 'Eclipse:-2012|Eclipse Cross:2018-|Endeavor:-2011|Galant:-2012|Lancer:-2017|Mirage:2014-2025|Mirage G4:2017-2025|Outlander|Outlander Sport:2011-',
    'Nissan': '350Z:-2009|370Z:2009-2020|Altima|Ariya:2023-|Armada|Cube:2009-2014|Frontier|GT-R:2009-2024|Juke:2011-2017|Kicks:2018-|LEAF:2011-|Maxima:-2023|Murano|NV200:2013-2021|Pathfinder|Quest:-2017|Rogue:2008-|Rogue Sport:2017-2022|Sentra|Titan:-2024|Versa:2007-|Xterra:-2015|Z:2023-',
    'Polestar': '2:2021-|3:2025-',
    'Pontiac': 'G6:-2010|G8:2008-2009|Grand Prix:-2008|Torrent:2006-2009|Vibe:-2010',
    'Porsche': '718 Boxster:2017-|718 Cayman:2017-|911|Boxster:-2016|Cayenne|Cayman:2006-2016|Macan:2015-|Panamera:2010-|Taycan:2020-',
    'Ram': '1500:2011-|1500 Classic:2019-2024|2500:2011-|3500:2011-|ProMaster:2014-|ProMaster City:2015-2022',
    'Rivian': 'R1S:2022-|R1T:2022-',
    'Saturn': 'Aura:2007-2009|Ion:-2007|Outlook:2007-2010|Vue:-2009',
    'Scion': 'FR-S:2013-2016|iA:2016-2016|iM:2016-2016|tC:-2016|xB:-2015|xD:2008-2014',
    'Subaru': 'Ascent:2019-|BRZ:2013-|Crosstrek:2013-|Forester|Impreza|Legacy:-2025|Outback|Solterra:2023-|Tribeca:2006-2014|WRX:2012-',
    'Tesla': 'Cybertruck:2024-|Model 3:2017-|Model S:2012-|Model X:2016-|Model Y:2020-',
    'Toyota': '4Runner|86:2017-2020|Avalon:-2022|bZ4X:2023-|C-HR:2018-2022|Camry|Corolla|Corolla Cross:2022-|Crown:2023-|FJ Cruiser:2007-2014|GR86:2022-|Grand Highlander:2024-|Highlander|Land Cruiser:-2021,2024-|Matrix:-2013|Prius|Prius Prime:2017-|RAV4|Sequoia|Sienna|Supra:2020-|Tacoma|Tundra|Venza:2009-2015,2021-2024|Yaris:2007-2020',
    'Volkswagen': 'Arteon:2019-2023|Atlas:2018-|Atlas Cross Sport:2020-|Beetle:-2010,2012-2019|CC:2009-2017|Eos:2007-2016|Golf:-2021|Golf R:2012-|GTI|ID. Buzz:2025-|ID.4:2021-|Jetta|Passat:-2022|Taos:2022-|Tiguan:2009-|Touareg:-2017',
    'Volvo': 'C30:2008-2013|C40 Recharge:2022-2024|EX30:2025-|EX90:2025-|S40:-2011|S60|S90:2017-|V60:2015-|V90:2017-2021|XC40:2019-|XC60:2010-|XC70:-2016|XC90'
  }
};
