import { tierForFollowers } from "@/lib/domain/constants"
import type { Creator, CreatorMetric, CreatorTag, Currency, Platform } from "@/lib/domain/types"

const AGES = ["13-17", "18-24", "25-34", "35-44", "45-54", "55+"]

function ageMix(primary: string) {
  const mix: Record<string, number> = {}
  for (const age of AGES) mix[age] = age === primary ? 46 : 10
  const sum = Object.values(mix).reduce((total, value) => total + value, 0)
  mix[primary] += 100 - sum
  return mix
}

function geo(primary: string, secondary?: string) {
  if (!secondary) return [{ country: primary, percent: 84 }, { country: "Other", percent: 16 }]
  return [
    { country: primary, percent: 72 },
    { country: secondary, percent: 18 },
    { country: "Other", percent: 10 },
  ]
}

type Draft = [
  name: string,
  handle: string,
  platform: Platform,
  country: string,
  city: string,
  niche: string,
  subs: string,
  followers: number,
  views: number,
  er: number,
  age: string,
  female: number,
  languages: string,
  formats: string,
  duration: number,
  rateMin: number,
  rateMax: number,
  currency: Currency,
  categories: string,
  tags: string,
  creatorType: string,
  secondaryGeo: string,
]

const ROWS: Draft[] = [
  ["Meera Dalvi", "demo.meera.dalvi", "instagram", "India", "Mumbai", "Beauty", "Skincare|SPF", 86000, 24000, 4.2, "25-34", 78, "English|Hindi", "Reel|Story", 24, 25000, 45000, "INR", "Skincare|Beauty", "skincare|spf|routine", "Reviewer", "United Arab Emirates"],
  ["Aanya Kulkarni", "demo.aanya.kulkarni", "instagram", "India", "Delhi", "Beauty", "Makeup|GRWM", 142000, 31000, 2.8, "18-24", 82, "English|Hindi", "Reel|Story", 28, 70000, 140000, "INR", "Makeup|Beauty", "makeup|grwm", "Reviewer", ""],
  ["Rhea Borges", "demo.rhea.borges", "instagram", "India", "Bengaluru", "Beauty", "Clean beauty|Ingredients", 54000, 18000, 5.1, "25-34", 74, "English", "Reel|Story", 22, 18000, 32000, "INR", "Skincare|Beauty", "clean-beauty|ingredients", "Expert", ""],
  ["Sana Qureshi", "demo.sana.qureshi", "youtube", "India", "Mumbai", "Beauty", "Skincare|Reviews", 210000, 48000, 3.4, "25-34", 70, "English|Hindi", "YouTube Short|Long-form review", 40, 90000, 180000, "INR", "Skincare|Reviews", "reviews|skincare", "Reviewer", ""],
  ["Ishaan Vohra", "demo.ishaan.vohra", "instagram", "India", "Pune", "Beauty", "Grooming|Skincare", 67000, 15000, 3.6, "18-24", 22, "English|Hindi", "Reel|Story", 20, 20000, 38000, "INR", "Grooming|Beauty", "grooming|men", "Reviewer", ""],
  ["Tara Menon", "demo.tara.menon", "tiktok", "India", "Kochi", "Beauty", "Skincare|Routines", 98000, 41000, 6.2, "18-24", 80, "English|Malayalam", "TikTok|Reel", 18, 30000, 55000, "INR", "Skincare|Beauty", "routine|short-form", "Lifestyle", ""],
  ["Devika Rao", "demo.devika.rao", "instagram", "India", "Hyderabad", "Beauty", "Haircare|Beauty", 320000, 52000, 2.1, "25-34", 76, "English|Telugu", "Reel|Story", 26, 120000, 240000, "INR", "Haircare|Beauty", "haircare", "Lifestyle", ""],
  ["Kabir Sethi", "demo.kabir.sethi", "youtube", "India", "Delhi", "Beauty", "Beauty|Commentary", 890000, 120000, 1.6, "18-24", 62, "English|Hindi", "YouTube Short|Long-form review", 50, 400000, 900000, "INR", "Beauty|Culture", "commentary|beauty", "Entertainer", "United States"],
  ["Kiara D'Souza", "demo.kiara.dsouza", "instagram", "India", "Mumbai", "Beauty", "Skincare|UGC", 8200, 3600, 6.8, "18-24", 84, "English|Hindi", "Reel|Story", 16, 8000, 15000, "INR", "Skincare|UGC", "ugc|skincare", "Reviewer", ""],
  ["Nia Kapoor", "demo.nia.kapoor", "instagram", "India", "Mumbai", "Fashion", "Styling|Fashion", 175000, 40000, 2.4, "25-34", 72, "English|Hindi", "Reel|Story", 22, 80000, 160000, "INR", "Fashion|Styling", "styling|fashion", "Lifestyle", ""],
  ["Priya Raman", "demo.priya.raman", "instagram", "India", "Chennai", "Fashion", "Ethnic wear|Fashion", 91000, 22000, 3.8, "25-34", 84, "English|Tamil", "Reel|Story", 25, 28000, 52000, "INR", "Fashion", "ethnic-wear", "Lifestyle", ""],
  ["Omar Farid", "demo.omar.farid", "instagram", "United Arab Emirates", "Dubai", "Fashion", "Menswear|Fashion", 128000, 26000, 2.2, "25-34", 30, "English|Arabic", "Reel|Story", 24, 1500, 3500, "USD", "Fashion|Menswear", "menswear", "Lifestyle", "India"],
  ["Lila Moreau", "demo.lila.moreau", "instagram", "United Kingdom", "London", "Fashion", "Vintage|Fashion", 64000, 19000, 4.4, "25-34", 80, "English|French", "Reel|Story", 21, 800, 1800, "USD", "Fashion", "vintage", "Lifestyle", "France"],
  ["Jonah Ellis", "demo.jonah.ellis", "tiktok", "United States", "Los Angeles", "Fashion", "Streetwear|Fashion", 240000, 90000, 4.8, "18-24", 48, "English", "TikTok|Reel", 16, 2500, 6000, "USD", "Fashion", "streetwear", "Entertainer", ""],
  ["Helen Cho", "demo.helen.cho", "instagram", "Singapore", "Singapore", "Fashion", "Workwear|Fashion", 73000, 14000, 3.1, "25-34", 77, "English", "Reel|Story", 23, 900, 2000, "USD", "Fashion", "workwear", "Lifestyle", ""],
  ["Arjun Malhotra", "demo.arjun.malhotra", "instagram", "India", "Delhi", "Fitness", "Strength|Home workouts", 156000, 38000, 3.3, "25-34", 28, "English|Hindi", "Reel|Story", 30, 60000, 120000, "INR", "Fitness", "strength|home-workout", "Expert", ""],
  ["Rohan Deshmukh", "demo.rohan.deshmukh", "youtube", "India", "Pune", "Fitness", "Nutrition|Fitness", 410000, 70000, 2.4, "18-24", 35, "English|Hindi|Marathi", "YouTube Short|Long-form review", 45, 150000, 280000, "INR", "Fitness|Food", "nutrition", "Expert", ""],
  ["Farah Iqbal", "demo.farah.iqbal", "instagram", "India", "Bengaluru", "Fitness", "Yoga|Wellness", 47000, 12000, 4.6, "25-34", 79, "English|Hindi", "Reel|Story", 32, 15000, 28000, "INR", "Fitness|Lifestyle", "yoga|wellness", "Expert", ""],
  ["Maya Ellison", "demo.maya.ellison", "instagram", "United States", "Austin", "Fitness", "Running|Strength", 88000, 21000, 4.1, "25-34", 68, "English", "Reel|Story", 28, 700, 1600, "USD", "Fitness", "running", "Expert", ""],
  ["Elise Navarro", "demo.elise.navarro", "tiktok", "United States", "Miami", "Fitness", "Pilates|Lifestyle", 190000, 75000, 5.4, "25-34", 81, "English|Spanish", "TikTok|Reel", 18, 2000, 4500, "USD", "Fitness|Lifestyle", "pilates", "Lifestyle", ""],
  ["Tom Adler", "demo.tom.adler", "youtube", "United Kingdom", "London", "Fitness", "Reviews|Training", 260000, 40000, 2.0, "25-34", 40, "English", "YouTube Short|Long-form review", 48, 2000, 5000, "USD", "Fitness", "reviews", "Reviewer", ""],
  ["Neel Joshi", "demo.neel.joshi", "instagram", "India", "Mumbai", "Food", "Recipes|Street food", 210000, 55000, 3.5, "25-34", 46, "English|Hindi", "Reel|Story", 27, 75000, 140000, "INR", "Food", "recipes|street-food", "Entertainer", ""],
  ["Anika Bose", "demo.anika.bose", "instagram", "India", "Kolkata", "Food", "Baking|Recipes", 58000, 16000, 4.9, "18-24", 72, "English|Bengali", "Reel|Story", 24, 18000, 34000, "INR", "Food", "baking", "Lifestyle", ""],
  ["Clara Nguyen", "demo.clara.nguyen", "tiktok", "United States", "New York", "Food", "Recipes|Home cooking", 132000, 60000, 5.8, "25-34", 64, "English", "TikTok|Reel", 20, 1500, 3200, "USD", "Food", "recipes", "Lifestyle", ""],
  ["Samir Haddad", "demo.samir.haddad", "instagram", "United Arab Emirates", "Dubai", "Food", "Restaurants|Food", 96000, 20000, 2.7, "25-34", 48, "English|Arabic", "Reel|Story", 22, 1200, 2800, "USD", "Food|Travel", "restaurants", "Lifestyle", ""],
  ["Jules Marin", "demo.jules.marin", "instagram", "France", "Paris", "Food", "Coffee|Food", 44000, 9000, 3.9, "25-34", 58, "French|English", "Reel|Story", 26, 600, 1400, "USD", "Food", "coffee", "Lifestyle", ""],
  ["Aditya Kulkarni", "demo.aditya.kulkarni", "youtube", "India", "Bengaluru", "Tech", "Gadgets|Reviews", 520000, 90000, 2.2, "25-34", 24, "English|Hindi", "YouTube Short|Long-form review", 55, 200000, 450000, "INR", "Tech|Reviews", "gadgets|reviews", "Reviewer", ""],
  ["Vikram Iyer", "demo.vikram.iyer", "instagram", "India", "Hyderabad", "Tech", "Productivity|Apps", 74000, 14000, 3.4, "25-34", 30, "English|Telugu", "Reel|Story", 29, 22000, 40000, "INR", "Tech|Education", "productivity", "Expert", ""],
  ["Nora Feldman", "demo.nora.feldman", "youtube", "United States", "San Francisco", "Tech", "Consumer tech|Apps", 180000, 32000, 2.6, "25-34", 38, "English", "YouTube Short|Long-form review", 50, 3000, 7000, "USD", "Tech", "apps|reviews", "Reviewer", ""],
  ["Evan Cole", "demo.evan.cole", "tiktok", "United States", "Seattle", "Tech", "Apps|Short reviews", 6400, 2900, 7.1, "18-24", 34, "English", "TikTok", 14, 250, 600, "USD", "Tech|UGC", "ugc|apps", "Reviewer", ""],
  ["Leah Okonkwo", "demo.leah.okonkwo", "tiktok", "Canada", "Toronto", "Tech", "Apps|Explainers", 110000, 48000, 5.1, "18-24", 46, "English", "TikTok|Reel", 17, 1200, 2600, "USD", "Tech|Education", "explainers", "Expert", ""],
  ["Ben Carter", "demo.ben.carter", "youtube", "United Kingdom", "London", "Tech", "Audio|Gadgets", 305000, 50000, 1.9, "25-34", 22, "English", "YouTube Short|Long-form review", 60, 2500, 6000, "USD", "Tech", "audio|gadgets", "Reviewer", ""],
  ["Riya Shah", "demo.riya.shah", "youtube", "India", "Mumbai", "Gaming", "Mobile games|Reviews", 640000, 140000, 3.1, "18-24", 36, "English|Hindi", "YouTube Short|Long-form review", 40, 180000, 360000, "INR", "Gaming|Tech", "mobile-games", "Entertainer", ""],
  ["Chris Dalton", "demo.chris.dalton", "tiktok", "United States", "Austin", "Gaming", "PC gaming|Clips", 280000, 110000, 6.4, "18-24", 18, "English", "TikTok", 15, 2000, 4500, "USD", "Gaming", "pc-gaming", "Entertainer", ""],
  ["Aisha Rahman", "demo.aisha.rahman", "instagram", "Singapore", "Singapore", "Gaming", "Gaming|Lifestyle", 52000, 11000, 4.2, "18-24", 40, "English", "Reel|Story", 22, 700, 1500, "USD", "Gaming|Lifestyle", "gaming-lifestyle", "Lifestyle", ""],
  ["Mateo Silva", "demo.mateo.silva", "youtube", "United States", "Los Angeles", "Gaming", "Console|Reviews", 1200000, 180000, 1.4, "18-24", 20, "English|Spanish", "YouTube Short|Long-form review", 70, 12000, 28000, "USD", "Gaming", "console", "Entertainer", ""],
  ["Karan Mehta", "demo.karan.mehta", "instagram", "India", "Mumbai", "Finance", "Personal finance|Investing", 230000, 40000, 2.9, "25-34", 32, "English|Hindi", "Reel|Story", 35, 100000, 200000, "INR", "Finance|Education", "investing|money", "Expert", ""],
  ["Imran Qazi", "demo.imran.qazi", "instagram", "India", "Bengaluru", "Finance", "Careers|Money", 68000, 13000, 3.7, "25-34", 34, "English|Hindi", "Reel|Story", 32, 20000, 38000, "INR", "Finance|Education", "careers|money", "Expert", ""],
  ["Hannah Brooks", "demo.hannah.brooks", "youtube", "United States", "New York", "Finance", "Personal finance", 410000, 60000, 2.3, "25-34", 48, "English", "YouTube Short|Long-form review", 55, 5000, 11000, "USD", "Finance", "personal-finance", "Expert", ""],
  ["Sophie Laurent", "demo.sophie.laurent", "instagram", "France", "Paris", "Finance", "Money|Lifestyle", 39000, 7000, 3.2, "25-34", 60, "French|English", "Reel|Story", 28, 500, 1200, "USD", "Finance|Lifestyle", "money", "Lifestyle", ""],
  ["Ananya Krishnan", "demo.ananya.krishnan", "instagram", "India", "Goa", "Travel", "India travel|Guides", 175000, 36000, 3.0, "25-34", 62, "English|Hindi", "Reel|Story", 24, 70000, 130000, "INR", "Travel|Lifestyle", "india-travel", "Lifestyle", ""],
  ["Owen Blake", "demo.owen.blake", "tiktok", "United Kingdom", "London", "Travel", "City guides|Travel", 99000, 42000, 5.2, "25-34", 52, "English", "TikTok|Reel", 18, 1100, 2400, "USD", "Travel", "city-guides", "Lifestyle", ""],
  ["Leila Haddad", "demo.leila.haddad", "instagram", "United Arab Emirates", "Dubai", "Travel", "Hotels|Travel", 260000, 48000, 2.1, "25-34", 58, "English|Arabic", "Reel|Story", 26, 2500, 6000, "USD", "Travel|Lifestyle", "hotels", "Lifestyle", ""],
  ["Nina Alvarez", "demo.nina.alvarez", "instagram", "Australia", "Sydney", "Travel", "Food travel", 82000, 17000, 3.6, "25-34", 66, "English", "Reel|Story", 23, 900, 2000, "USD", "Travel|Food", "food-travel", "Lifestyle", ""],
  ["Zara Siddiqui", "demo.zara.siddiqui", "instagram", "India", "Delhi", "Lifestyle", "Home|Routines", 125000, 28000, 3.2, "25-34", 75, "English|Hindi", "Reel|Story", 22, 45000, 90000, "INR", "Lifestyle|Home", "home|routines", "Lifestyle", ""],
  ["Aditi Narang", "demo.aditi.narang", "instagram", "India", "Mumbai", "Lifestyle", "Beauty-adjacent routines", 48000, 14000, 5.5, "18-24", 81, "English|Hindi", "Reel|Story", 19, 15000, 28000, "INR", "Lifestyle|Beauty", "routines", "Lifestyle", ""],
  ["Emily Hart", "demo.emily.hart", "instagram", "United States", "Chicago", "Lifestyle", "Daily routines", 210000, 45000, 2.5, "25-34", 78, "English", "Reel|Story", 21, 2200, 4800, "USD", "Lifestyle", "routines", "Lifestyle", ""],
  ["Marcus Hale", "demo.marcus.hale", "youtube", "United States", "Los Angeles", "Lifestyle", "Vlogs|Culture", 760000, 95000, 1.5, "25-34", 44, "English", "YouTube Short|Long-form review", 65, 8000, 18000, "USD", "Lifestyle", "vlogs", "Entertainer", ""],
  ["Fatima Noor", "demo.fatima.noor", "instagram", "United Arab Emirates", "Abu Dhabi", "Lifestyle", "Family|Home", 57000, 10000, 3.3, "25-34", 70, "English|Arabic", "Reel|Story", 24, 800, 1800, "USD", "Lifestyle|Parenting", "family", "Lifestyle", ""],
  ["Shreya Kapoor", "demo.shreya.kapoor", "instagram", "India", "Bengaluru", "Parenting", "Toddlers|Parenting", 93000, 20000, 4.0, "25-34", 86, "English|Hindi", "Reel|Story", 26, 30000, 55000, "INR", "Parenting|Lifestyle", "toddlers", "Lifestyle", ""],
  ["Pooja Nair", "demo.pooja.nair", "instagram", "India", "Kochi", "Parenting", "Family meals|Parenting", 36000, 9000, 5.0, "25-34", 88, "English|Malayalam", "Reel|Story", 23, 12000, 22000, "INR", "Parenting|Food", "family-meals", "Lifestyle", ""],
  ["Danielle Cooper", "demo.danielle.cooper", "tiktok", "United States", "Denver", "Parenting", "Home|Parenting", 140000, 52000, 4.7, "25-34", 84, "English", "TikTok|Reel", 19, 1500, 3200, "USD", "Parenting", "home", "Lifestyle", ""],
  ["Huda Al Farsi", "demo.huda.alfarsi", "instagram", "United Arab Emirates", "Dubai", "Parenting", "Early years|Parenting", 61000, 11000, 2.8, "25-34", 82, "Arabic|English", "Reel|Story", 25, 1000, 2200, "USD", "Parenting|Lifestyle", "early-years", "Lifestyle", ""],
  ["Neha Bansal", "demo.neha.bansal", "youtube", "India", "Delhi", "Education", "Study skills|Exams", 480000, 80000, 3.0, "18-24", 54, "English|Hindi", "YouTube Short|Long-form review", 42, 140000, 260000, "INR", "Education", "study|exams", "Expert", ""],
  ["Lavanya Krish", "demo.lavanya.krish", "instagram", "India", "Chennai", "Education", "Exams|Notes", 72000, 18000, 4.3, "18-24", 58, "English|Tamil", "Reel|Story", 30, 20000, 36000, "INR", "Education", "exams", "Expert", ""],
  ["Oliver Grant", "demo.oliver.grant", "youtube", "United Kingdom", "London", "Education", "Careers|Learning", 155000, 28000, 2.4, "25-34", 42, "English", "YouTube Short|Long-form review", 48, 1800, 4000, "USD", "Education|Finance", "careers", "Expert", ""],
  ["Yusuf Rahman", "demo.yusuf.rahman", "instagram", "United Arab Emirates", "Dubai", "Education", "Careers|Early career", 28000, 5000, 2.6, "25-34", 40, "English|Arabic", "Reel|Story", 28, 400, 900, "USD", "Education", "early-career", "Expert", ""],
]

export function buildSeedCreators(now = "2026-08-18T00:00:00.000Z") {
  const creators: Creator[] = []
  const creatorMetrics: CreatorMetric[] = []
  const creatorTags: CreatorTag[] = []

  ROWS.forEach((row, index) => {
    const [
      name, handle, platform, country, city, niche, subs, followers, views, er, age, female, languages,
      formats, duration, rateMin, rateMax, currency, categories, tags, creatorType, secondaryGeo,
    ] = row
    const id = `demo_creator_${String(index + 1).padStart(2, "0")}`
    const subNiches = subs.split("|").filter(Boolean)
    const tagList = tags.split("|").filter(Boolean)
    const other = Math.min(6, Math.max(2, Math.round((100 - female) * 0.08)))
    const male = Math.max(0, 100 - female - other)
    creators.push({
      id,
      name,
      handle,
      platform,
      country,
      city,
      niche,
      subNiches,
      tier: tierForFollowers(followers),
      languages: languages.split("|").filter(Boolean),
      contentFormats: formats.split("|").filter(Boolean),
      creatorType,
      previousCategories: categories.split("|").filter(Boolean),
      tags: tagList,
      internalNotes: "Fictional demo profile for product testing. Not a real person and not a real performance history.",
      status: "active",
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    })
    creatorMetrics.push({
      creatorId: id,
      followers,
      averageViews: views,
      engagementRate: er,
      audienceAge: age,
      audienceAgeMix: ageMix(age),
      audienceGender: { female, male, other },
      audienceGeography: geo(country, secondaryGeo || undefined),
      averageVideoDurationSec: duration,
      estimatedRateMin: rateMin,
      estimatedRateMax: rateMax,
      rateCurrency: currency,
      lastVerifiedAt: "2026-08-12",
    })
    for (const tag of tagList) creatorTags.push({ creatorId: id, tag })
  })

  return { creators, creatorMetrics, creatorTags }
}
