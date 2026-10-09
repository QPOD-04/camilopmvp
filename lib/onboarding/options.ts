export const INDUSTRIES = [
  "Beauty and personal care",
  "Fashion",
  "Food and beverage",
  "Health and wellness",
  "Consumer electronics",
  "Home and lifestyle",
  "Finance",
  "Education",
  "Entertainment",
  "Software and apps",
  "Travel",
  "Other",
] as const

export const COMPANY_SIZES = ["1–10", "11–50", "51–200", "201–1,000", "1,000+"] as const

export const MARKETING_OBJECTIVES = [
  "Awareness",
  "Product launch",
  "Sales",
  "User-generated content",
  "App installs",
  "Community",
] as const

export const CAMPAIGN_TYPES = ["Influencer Marketing", "Affiliate Marketing", "Clipping"] as const

export const CREATOR_TYPES = ["UGC creator", "Influencer", "Clipper", "Affiliate", "Hybrid"] as const

export const CONTENT_CATEGORIES = [
  "Beauty",
  "Fashion",
  "Fitness",
  "Food",
  "Tech",
  "Finance",
  "Travel",
  "Gaming",
  "Education",
  "Lifestyle",
  "Parenting",
  "Comedy",
] as const

export const CONTENT_TYPES = ["Reels", "Stories", "Feed posts", "YouTube videos", "YouTube Shorts", "TikToks", "Livestreams"] as const

/** Languages a creator speaks or an audience understands. Searchable in the form. */
export const LANGUAGES = [
  "Abkhazian", "Afar", "Afrikaans", "Akan", "Albanian", "Amharic", "Arabic", "Aragonese",
  "Armenian", "Assamese", "Avaric", "Awadhi", "Aymara", "Azerbaijani", "Bambara", "Bashkir",
  "Basque", "Belarusian", "Bengali", "Bhojpuri", "Bislama", "Bodo", "Bosnian", "Breton",
  "Bulgarian", "Burmese", "Cantonese", "Catalan", "Chamorro", "Chechen", "Chinese (Mandarin)",
  "Chuvash", "Cornish", "Corsican", "Cree", "Croatian", "Czech", "Danish", "Dhivehi", "Dogri",
  "Dutch", "Dzongkha", "English", "Esperanto", "Estonian", "Ewe", "Faroese", "Fijian", "Filipino",
  "Finnish", "French", "Frisian", "Fula", "Galician", "Ganda", "Georgian", "German", "Greek",
  "Greenlandic", "Guarani", "Gujarati", "Haitian Creole", "Haryanvi", "Hausa", "Hebrew", "Hindi",
  "Hinglish", "Hungarian", "Icelandic", "Igbo", "Indonesian", "Inuktitut", "Inupiaq", "Irish",
  "Italian", "Japanese", "Javanese", "Kannada", "Kashmiri", "Kazakh", "Khasi", "Khmer", "Kikuyu",
  "Kinyarwanda", "Kongo", "Konkani", "Korean", "Kurdish", "Kurukh", "Kyrgyz", "Lao", "Latin",
  "Latvian", "Limburgish", "Lingala", "Lithuanian", "Luxembourgish", "Macedonian", "Maithili",
  "Malagasy", "Malay", "Malayalam", "Maltese", "Manipuri", "Manx", "Marathi", "Marshallese",
  "Marwari", "Mizo", "Mongolian", "Māori", "Nauru", "Navajo", "Nepali", "Northern Sami",
  "Norwegian", "Nyanja", "Occitan", "Odia", "Oromo", "Ossetic", "Pashto", "Persian", "Polish",
  "Portuguese", "Punjabi", "Quechua", "Rajasthani", "Romanian", "Romansh", "Rundi", "Russian",
  "Samoan", "Sango", "Sanskrit", "Santali", "Sardinian", "Scottish Gaelic", "Serbian", "Shona",
  "Sindhi", "Sinhala", "Slovak", "Slovenian", "Somali", "Southern Sotho", "Spanish", "Sundanese",
  "Swahili", "Swati", "Swedish", "Tahitian", "Tajik", "Tamil", "Tatar", "Telugu", "Thai",
  "Tibetan", "Tigrinya", "Tongan", "Tsonga", "Tswana", "Tulu", "Turkish", "Turkmen", "Ukrainian",
  "Urdu", "Uyghur", "Uzbek", "Venda", "Vietnamese", "Walloon", "Welsh", "Wolof", "Xhosa",
  "Yiddish", "Yoruba", "Zhuang", "Zulu",
] as const

export const AGE_GROUPS = ["13–17", "18–24", "25–34", "35–44", "45+"] as const

export const AUDIENCE_GENDERS = ["Mostly women", "Mostly men", "Balanced", "Other / mixed"] as const

/** Every inhabited country and territory, alphabetical. */
export const COUNTRIES = [
  "Afghanistan", "Åland Islands", "Albania", "Algeria", "American Samoa", "Andorra", "Angola",
  "Anguilla", "Antigua and Barbuda", "Argentina", "Armenia", "Aruba", "Australia", "Austria",
  "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize",
  "Benin", "Bermuda", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil",
  "British Virgin Islands", "Brunei", "Bulgaria", "Burkina Faso", "Burundi", "Cambodia",
  "Cameroon", "Canada", "Cape Verde", "Caribbean Netherlands", "Cayman Islands",
  "Central African Republic", "Chad", "Chile", "China", "Christmas Island",
  "Cocos (Keeling) Islands", "Colombia", "Comoros", "Cook Islands", "Costa Rica", "Côte d'Ivoire",
  "Croatia", "Cuba", "Curaçao", "Cyprus", "Czechia", "Democratic Republic of the Congo", "Denmark",
  "Djibouti", "Dominica", "Dominican Republic", "Ecuador", "Egypt", "El Salvador",
  "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia", "Falkland Islands",
  "Faroe Islands", "Fiji", "Finland", "France", "French Guiana", "French Polynesia", "Gabon",
  "Gambia", "Georgia", "Germany", "Ghana", "Gibraltar", "Greece", "Greenland", "Grenada",
  "Guadeloupe", "Guam", "Guatemala", "Guernsey", "Guinea", "Guinea-Bissau", "Guyana", "Haiti",
  "Honduras", "Hong Kong", "Hungary", "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland",
  "Isle of Man", "Israel", "Italy", "Jamaica", "Japan", "Jersey", "Jordan", "Kazakhstan", "Kenya",
  "Kiribati", "Kosovo", "Kuwait", "Kyrgyzstan", "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia",
  "Libya", "Liechtenstein", "Lithuania", "Luxembourg", "Macao", "Madagascar", "Malawi", "Malaysia",
  "Maldives", "Mali", "Malta", "Marshall Islands", "Martinique", "Mauritania", "Mauritius",
  "Mayotte", "Mexico", "Micronesia", "Moldova", "Monaco", "Mongolia", "Montenegro", "Montserrat",
  "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru", "Nepal", "Netherlands", "New Caledonia",
  "New Zealand", "Nicaragua", "Niger", "Nigeria", "Niue", "Norfolk Island", "North Korea",
  "North Macedonia", "Northern Mariana Islands", "Norway", "Oman", "Pakistan", "Palau",
  "Palestine", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland",
  "Portugal", "Puerto Rico", "Qatar", "Republic of the Congo", "Réunion", "Romania", "Russia",
  "Rwanda", "Saint Barthélemy", "Saint Helena", "Saint Kitts and Nevis", "Saint Lucia",
  "Saint Martin", "Saint Pierre and Miquelon", "Saint Vincent and the Grenadines", "Samoa",
  "San Marino", "São Tomé and Príncipe", "Saudi Arabia", "Senegal", "Serbia", "Seychelles",
  "Sierra Leone", "Singapore", "Sint Maarten", "Slovakia", "Slovenia", "Solomon Islands",
  "Somalia", "South Africa", "South Korea", "South Sudan", "Spain", "Sri Lanka", "Sudan",
  "Suriname", "Svalbard and Jan Mayen", "Sweden", "Switzerland", "Syria", "Taiwan", "Tajikistan",
  "Tanzania", "Thailand", "Timor-Leste", "Togo", "Tokelau", "Tonga", "Trinidad and Tobago",
  "Tunisia", "Türkiye", "Turkmenistan", "Turks and Caicos Islands", "Tuvalu", "Uganda", "Ukraine",
  "United Arab Emirates", "United Kingdom", "United States", "Uruguay", "US Virgin Islands",
  "Uzbekistan", "Vanuatu", "Vatican City", "Venezuela", "Vietnam", "Wallis and Futuna",
  "Western Sahara", "Yemen", "Zambia", "Zimbabwe",
] as const

/** Shown first in country pickers because most Camilot accounts are there. */
export const PINNED_COUNTRIES = ["India"] as const
