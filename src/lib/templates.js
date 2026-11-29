/**
 * Business-type website templates.
 * Each template has a distinct visual layoutStyle (single-page scroll).
 * Cart/checkout is an optional add-on (Profile → Plan), not included in templates.
 */

import { VERTICAL_ALIASES, VERTICAL_CATALOG } from "./vertical-catalog";

export const TEMPLATE_CATEGORIES = [
  { id: "food", label: "Food and drink", templateIds: ["bakery", "restaurant"] },
  {
    id: "home",
    label: "Home services",
    templateIds: [
      "cleaning",
      "roofing",
      "plumber",
      "hvac",
      "construction",
      "electrician",
      "landscaping",
      "painting",
      "pest",
      "garagedoor",
      "flooring",
      "moving",
      "junk",
      "pool",
      "solar",
    ],
  },
  {
    id: "health",
    label: "Health and personal care",
    templateIds: [
      "clinic",
      "dentist",
      "chiro",
      "medspa",
      "vet",
      "homecare",
      "gym",
      "barber",
      "childcare",
    ],
  },
  {
    id: "professional",
    label: "Professional services",
    templateIds: ["services", "law", "accountant", "insurance", "mortgage", "advisor", "coaching"],
  },
  {
    id: "realestate",
    label: "Real estate",
    templateIds: ["realestate", "propertymanager"],
  },
  { id: "auto", label: "Auto", templateIds: ["auto", "towing", "carwash"] },
  { id: "shops", label: "Shops", templateIds: ["shop", "perfume"] },
  { id: "creative", label: "Creative", templateIds: ["portfolio", "webstudio"] },
  { id: "events", label: "Events and stays", templateIds: ["events", "lodging"] },
  {
    id: "community",
    label: "Community",
    templateIds: ["nonprofit", "church", "tutoring"],
  },
  { id: "general", label: "General", templateIds: ["company", "other"] },
];

export const TEMPLATE_IDS = TEMPLATE_CATEGORIES.flatMap((category) => category.templateIds);

const CATEGORY_BY_TEMPLATE = Object.fromEntries(
  TEMPLATE_CATEGORIES.flatMap((category) =>
    category.templateIds.map((id) => [id, category]),
  ),
);

/** Map onboarding business_type values → template id */
export const BUSINESS_TYPE_TO_TEMPLATE = {
  bakery: "bakery",
  clinic: "clinic",
  restaurant: "restaurant",
  shop: "shop",
  services: "services",
  portfolio: "portfolio",
  realestate: "realestate",
  "real-estate": "realestate",
  coaching: "coaching",
  events: "events",
  nonprofit: "nonprofit",
  company: "company",
  perfume: "perfume",
  fragrance: "perfume",
  cleaning: "cleaning",
  cleaner: "cleaning",
  roofing: "roofing",
  roofer: "roofing",
  plumber: "plumber",
  plumbing: "plumber",
  law: "law",
  lawyer: "law",
  attorney: "law",
  hvac: "hvac",
  auto: "auto",
  "auto-repair": "auto",
  mechanic: "auto",
  construction: "construction",
  contractor: "construction",
  webstudio: "webstudio",
  "web-studio": "webstudio",
  "website-portfolio": "webstudio",
  other: "other",
  ...VERTICAL_ALIASES,
};

const img = (id, w = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=85`;

export const TEMPLATE_CATALOG = {
  bakery: {
    id: "bakery",
    label: "Bakery / cafe",
    description: "Editorial bakery look — oversized type and stacked photo bands.",
    commerce: false,
    dineOs: true,
    layoutStyle: "editorial",
    theme: {
      primary: "#6b3a1f",
      accent: "#1a120c",
      text: "#2c1810",
      muted: "#6b5344",
    },
    tagline: "Fresh baked daily",
    hero: {
      headline: (name) => name,
      subheadline:
        "Artisan breads, pastries, and coffee — stop by or message us for today’s specials.",
      cta: "See our menu",
      image: img("photo-1509440159596-0249088772ff", 2000),
    },
    aboutImage: img("photo-1555507036-ab1f4038808a", 2000),
    contactImage: img("photo-1495474472287-4d71bcdd2085", 2000),
    aboutBody: (name) =>
      `${name} is your neighborhood bakery. We bake from scratch and love serving regulars and first-time visitors alike.`,
    menuLabel: "Menu",
    menuItems: [
      {
        name: "Sourdough loaf",
        price: "$6",
        note: "Daily bake",
        image: img("photo-1549931319-a545dcf3bc73"),
      },
      {
        name: "Croissant",
        price: "$3.50",
        note: "Butter & almond",
        image: img("photo-1555507036-ab1f4038808a"),
      },
      {
        name: "Latte",
        price: "$4",
        note: "Hot or iced",
        image: img("photo-1495474472287-4d71bcdd2085"),
      },
    ],
    galleryLabel: "From the oven",
    galleryImages: [
      { caption: "Morning pastry case", image: img("photo-1558961363-fa8fdf82db35") },
      { caption: "Fresh baguettes", image: img("photo-1509440159596-0249088772ff") },
      { caption: "Coffee & cake", image: img("photo-1486427944299-d1955d23e34d") },
      { caption: "Cinnamon rolls", image: img("photo-1509365465985-25d11c17e812") },
      { caption: "Open kitchen", image: img("photo-1464349095431-e9a21285b5f3") },
      { caption: "Neighborhood favorite", image: img("photo-1578985545062-69928b1d9587") },
    ],
  },
  clinic: {
    id: "clinic",
    label: "Clinic / salon",
    description: "Calm split-panel clinic look with soft light and breathing room.",
    commerce: false,
    layoutStyle: "serene",
    theme: {
      primary: "#1f5c57",
      accent: "#e8f2f0",
      text: "#14302e",
      muted: "#5a736f",
    },
    tagline: "Care that feels personal",
    hero: {
      headline: (name) => name,
      subheadline:
        "Professional care in a calm space. View treatments and get in touch to book your next visit.",
      cta: "Book a meeting",
      image: img("photo-1560066984-138dadb4c035", 2000),
    },
    aboutImage: img("photo-1519494026892-80bbd2d6fd0d", 2000),
    contactImage: img("photo-1579684385127-1ef15d508118", 2000),
    aboutBody: (name) =>
      `${name} focuses on quality care and a welcoming experience. Tell clients your story and specialties here.`,
    menuLabel: "Services",
    menuItems: [
      {
        name: "Consultation",
        price: "From $40",
        note: "30 min",
        image: img("photo-1570172619644-dfd03ed5d881"),
      },
      {
        name: "Signature treatment",
        price: "From $80",
        note: "Most popular",
        image: img("photo-1540555700478-4be289fbecef"),
      },
      {
        name: "Follow-up visit",
        price: "From $50",
        note: "As needed",
        image: img("photo-1512290923902-8a9f81dc236c"),
      },
    ],
    galleryLabel: "Our space",
    galleryImages: [
      { caption: "Treatment room", image: img("photo-1519494026892-80bbd2d6fd0d") },
      { caption: "Calm waiting area", image: img("photo-1629909613654-28e377c37b09") },
      { caption: "Skincare ritual", image: img("photo-1570172619644-dfd03ed5d881") },
      { caption: "Fresh towels", image: img("photo-1540555700478-4be289fbecef") },
      { caption: "Natural light", image: img("photo-1512290923902-8a9f81dc236c") },
      { caption: "Detail care", image: img("photo-1487412947147-5cebf100ffc2") },
    ],
  },
  restaurant: {
    id: "restaurant",
    label: "Restaurant",
    description: "Dark dining theater — centered type and a dramatic menu list.",
    commerce: false,
    dineOs: true,
    layoutStyle: "theater",
    theme: {
      primary: "#c45c26",
      accent: "#0c0a09",
      text: "#f5f0eb",
      muted: "#a8a29e",
    },
    tagline: "Good food, good company",
    hero: {
      headline: (name) => name,
      subheadline:
        "Seasonal dishes and favorites. Browse the menu — contact us to enable full online ordering.",
      cta: "View menu",
      image: img("photo-1517248135467-4c7edcad34c4", 2000),
    },
    aboutImage: img("photo-1414235077428-338989a2e8c0", 2000),
    contactImage: img("photo-1559339352-11d035aa65de", 2000),
    aboutBody: (name) =>
      `${name} serves memorable meals with care. Share your chef’s story, hours, and what makes your kitchen special.`,
    menuLabel: "Menu",
    menuItems: [
      {
        name: "Chef’s special",
        price: "$18",
        note: "Today",
        image: img("photo-1546069901-ba9599a7e63c"),
      },
      {
        name: "House salad",
        price: "$12",
        note: "Vegetarian",
        image: img("photo-1512621776951-a57141f2eefd"),
      },
      {
        name: "Dessert plate",
        price: "$9",
        note: "Ask server",
        image: img("photo-1551024601-bec78aea704b"),
      },
    ],
    galleryLabel: "On the table",
    galleryImages: [
      { caption: "Tonight’s plating", image: img("photo-1414235077428-338989a2e8c0") },
      { caption: "Dining room", image: img("photo-1517248135467-4c7edcad34c4") },
      { caption: "Fresh ingredients", image: img("photo-1546069901-ba9599a7e63c") },
      { caption: "Dessert finish", image: img("photo-1551024601-bec78aea704b") },
      { caption: "Wine & share", image: img("photo-1559339352-11d035aa65de") },
      { caption: "Kitchen fire", image: img("photo-1556910103-1c02745aae4d") },
    ],
  },
  shop: {
    id: "shop",
    label: "Shop / store",
    description: "Retail-first layout with bold product grid and storefront energy.",
    commerce: false,
    layoutStyle: "retail",
    theme: {
      primary: "#0d9488",
      accent: "#0b1220",
      text: "#e2e8f0",
      muted: "#94a3b8",
    },
    tagline: "Find what you need",
    hero: {
      headline: (name) => name,
      subheadline:
        "Browse featured products below. Need cart and checkout? Contact us to add it as an add-on.",
      cta: "Browse products",
      image: img("photo-1441986300917-64674bd600d8", 2000),
    },
    aboutImage: img("photo-1556740738-b6a63e27c4df", 2000),
    contactImage: img("photo-1528698827591-e19ccd7bc23d", 2000),
    aboutBody: (name) =>
      `${name} brings you products you can trust. Update this story with your brand promise and what you sell.`,
    menuLabel: "Products",
    menuItems: [
      {
        name: "Featured item",
        price: "$24",
        note: "Best seller",
        image: img("photo-1523275335684-37898b6baf30"),
      },
      {
        name: "Starter pack",
        price: "$39",
        note: "Great gift",
        image: img("photo-1483985988355-763728e1935b"),
      },
      {
        name: "Essentials kit",
        price: "$55",
        note: "Bundle",
        image: img("photo-1441984904996-e0b6ba687e04"),
      },
    ],
    galleryLabel: "In store",
    galleryImages: [
      { caption: "Front of house", image: img("photo-1441986300917-64674bd600d8") },
      { caption: "Shelf details", image: img("photo-1441984904996-e0b6ba687e04") },
      { caption: "Gift picks", image: img("photo-1483985988355-763728e1935b") },
      { caption: "Checkout moment", image: img("photo-1556740738-b6a63e27c4df") },
      { caption: "New arrivals", image: img("photo-1523275335684-37898b6baf30") },
      { caption: "Local finds", image: img("photo-1528698827591-e19ccd7bc23d") },
    ],
  },
  services: {
    id: "services",
    label: "Professional services",
    description: "Process-rail layout with numbered offers and polished workspace photos.",
    commerce: false,
    layoutStyle: "process",
    theme: {
      primary: "#2563eb",
      accent: "#0f172a",
      text: "#e2e8f0",
      muted: "#94a3b8",
    },
    tagline: "Clear expertise. Practical results.",
    hero: {
      headline: (name) => name,
      subheadline:
        "Professional services for clients who want clarity and results. Get in touch to start a conversation.",
      cta: "Get in touch",
      image: img("photo-1521737711867-e3b97375f902", 2000),
    },
    aboutImage: img("photo-1497366216548-37526070297c", 2000),
    contactImage: img("photo-1556761175-5973dc0f32e7", 2000),
    aboutBody: (name) =>
      `${name} helps clients solve real problems. Use this space for your credentials, process, and who you serve.`,
    menuLabel: "Services",
    menuItems: [
      {
        name: "Strategy session",
        price: "Custom",
        note: "Intro call",
        image: img("photo-1552664730-d307ca884978"),
      },
      {
        name: "Core package",
        price: "Custom",
        note: "Most clients",
        image: img("photo-1600880292203-757bb62b4baf"),
      },
      {
        name: "Retainer",
        price: "Custom",
        note: "Ongoing",
        image: img("photo-1454165804606-c3d57bc86b40"),
      },
    ],
    galleryLabel: "How we work",
    galleryImages: [
      { caption: "Workshop", image: img("photo-1552664730-d307ca884978") },
      { caption: "Client meeting", image: img("photo-1600880292203-757bb62b4baf") },
      { caption: "Focus time", image: img("photo-1454165804606-c3d57bc86b40") },
      { caption: "Studio desk", image: img("photo-1497366216548-37526070297c") },
      { caption: "Team sync", image: img("photo-1521737711867-e3b97375f902") },
      { caption: "Handshake", image: img("photo-1556761175-5973dc0f32e7") },
    ],
  },
  portfolio: {
    id: "portfolio",
    label: "Portfolio / freelancer",
    description: "Asymmetric folio layout — name-forward with a bento work grid.",
    commerce: false,
    layoutStyle: "folio",
    premium: true,
    theme: {
      primary: "#84cc16",
      accent: "#0a0a0a",
      text: "#f4f4f5",
      muted: "#a1a1aa",
    },
    tagline: "Selected work & collaborations",
    hero: {
      headline: (name) => name,
      subheadline:
        "Designer, maker, or creative — show your best work and make it easy for clients to reach you.",
      cta: "View work",
      image: img("photo-1618005182384-a83a8bd57fbe", 2000),
    },
    aboutImage: img("photo-1558655146-d09347e92766", 2000),
    contactImage: img("photo-1517245386807-bb43f82c33c4", 2000),
    aboutBody: (name) =>
      `${name} is a creative practice focused on clear ideas and craft. Share your background, tools, and the kind of projects you love.`,
    menuLabel: "Services",
    menuItems: [
      {
        name: "Brand identity",
        price: "Project",
        note: "Logo & system",
        image: img("photo-1634942537034-2531766767d1"),
      },
      {
        name: "Web design",
        price: "Project",
        note: "Sites & product",
        image: img("photo-1460925895917-afdab827c52f"),
      },
      {
        name: "Creative direction",
        price: "Retainer",
        note: "Ongoing",
        image: img("photo-1558655146-9f40138edfeb"),
      },
    ],
    galleryLabel: "Selected work",
    galleryImages: [
      { caption: "Campaign system", image: img("photo-1618005182384-a83a8bd57fbe") },
      { caption: "Editorial layout", image: img("photo-1558655146-d09347e92766") },
      { caption: "Product UI", image: img("photo-1460925895917-afdab827c52f") },
      { caption: "Identity mark", image: img("photo-1634942537034-2531766767d1") },
      { caption: "Motion still", image: img("photo-1558655146-9f40138edfeb") },
      { caption: "Studio desk", image: img("photo-1517245386807-bb43f82c33c4") },
    ],
  },
  realestate: {
    id: "realestate",
    label: "Real estate",
    description: "Cinematic property showcase with parallax hero and listing cards.",
    commerce: false,
    layoutStyle: "estate",
    premium: true,
    theme: {
      primary: "#c9a227",
      accent: "#0b1426",
      text: "#f1f5f9",
      muted: "#94a3b8",
    },
    tagline: "Homes with presence",
    hero: {
      headline: (name) => name,
      subheadline:
        "Find your next home or list with confidence. Browse featured properties and book a private showing.",
      cta: "See listings",
      image: img("photo-1600596542815-ffad4c1539a9", 2000),
    },
    aboutImage: img("photo-1560518883-ce09059eeffa", 2000),
    contactImage: img("photo-1600585154340-be6161a56a0c", 2000),
    aboutBody: (name) =>
      `${name} helps buyers and sellers move with clarity. Share your market focus, neighborhoods, and how you guide clients.`,
    menuLabel: "Featured homes",
    menuItems: [
      {
        name: "Garden terrace home",
        price: "$620k",
        note: "3 bed · city edge",
        image: img("photo-1600585154340-be6161a56a0c"),
      },
      {
        name: "Light-filled loft",
        price: "$485k",
        note: "2 bed · downtown",
        image: img("photo-1502672260266-1c1ef2d93688"),
      },
      {
        name: "Quiet family villa",
        price: "$890k",
        note: "4 bed · suburbs",
        image: img("photo-1600596542815-ffad4c1539a9"),
      },
    ],
    galleryLabel: "Neighborhoods",
    galleryImages: [
      { caption: "Tree-lined streets", image: img("photo-1560518883-ce09059eeffa") },
      { caption: "Evening facade", image: img("photo-1600585154340-be6161a56a0c") },
      { caption: "Open living", image: img("photo-1502672260266-1c1ef2d93688") },
      { caption: "Kitchen light", image: img("photo-1484154218962-a197022b5858") },
      { caption: "City skyline", image: img("photo-1449824913935-59a10b8d2000") },
      { caption: "Quiet courtyard", image: img("photo-1600566753190-17f0baa2a6c3") },
    ],
  },
  coaching: {
    id: "coaching",
    label: "Coaching / courses",
    description: "Mentor-focus layout with portrait hero and program rows.",
    commerce: false,
    layoutStyle: "mentor",
    premium: true,
    theme: {
      primary: "#0f766e",
      accent: "#10201c",
      text: "#ecfdf5",
      muted: "#99b3a8",
    },
    tagline: "Clarity, momentum, results",
    hero: {
      headline: (name) => name,
      subheadline:
        "One-to-one coaching and practical programs that help people move forward with confidence.",
      cta: "Explore programs",
      image: img("photo-1573496359142-b8d87734a5a2", 2000),
    },
    aboutImage: img("photo-1522202176988-66273c2fd55f", 2000),
    contactImage: img("photo-1515187029135-18ee286d815b", 2000),
    aboutBody: (name) =>
      `${name} coaches people who want practical change. Share your method, who you serve, and what transformation looks like.`,
    menuLabel: "Programs",
    menuItems: [
      {
        name: "Discovery call",
        price: "Free",
        note: "30 min",
        image: img("photo-1515187029135-18ee286d815b"),
      },
      {
        name: "6-week intensive",
        price: "Apply",
        note: "Most popular",
        image: img("photo-1522202176988-66273c2fd55f"),
      },
      {
        name: "Group cohort",
        price: "Seasonal",
        note: "Limited seats",
        image: img("photo-1552664730-d307ca884978"),
      },
    ],
    galleryLabel: "Moments from the work",
    galleryImages: [
      { caption: "Deep focus session", image: img("photo-1573496359142-b8d87734a5a2") },
      { caption: "Workshop circle", image: img("photo-1522202176988-66273c2fd55f") },
      { caption: "Notebook planning", image: img("photo-1434030216411-0b793f4b4173") },
      { caption: "Quiet reflection", image: img("photo-1499750310107-5fef28a66643") },
      { caption: "Team breakthrough", image: img("photo-1552664730-d307ca884978") },
      { caption: "Celebration", image: img("photo-1515187029135-18ee286d815b") },
    ],
  },
  events: {
    id: "events",
    label: "Events / venues",
    description: "Night marquee energy with a schedule-style offer list.",
    commerce: false,
    layoutStyle: "marquee",
    premium: true,
    theme: {
      primary: "#fb7185",
      accent: "#09090b",
      text: "#fafafa",
      muted: "#a1a1aa",
    },
    tagline: "Nights worth showing up for",
    hero: {
      headline: (name) => name,
      subheadline:
        "Venue, nightlife, or productions — show the atmosphere, the lineup, and how to book.",
      cta: "See what’s on",
      image: img("photo-1470229722913-7c0e2dbbafd3", 2000),
    },
    aboutImage: img("photo-1514525253161-7a46d19cd819", 2000),
    contactImage: img("photo-1492684223066-81342ee5ff30", 2000),
    aboutBody: (name) =>
      `${name} creates unforgettable nights. Share your vibe, capacity, and what makes guests come back.`,
    menuLabel: "Experiences",
    menuItems: [
      {
        name: "Private hire",
        price: "Quote",
        note: "Full venue",
        image: img("photo-1514525253161-7a46d19cd819"),
      },
      {
        name: "Ticketed night",
        price: "From $25",
        note: "Doors 9pm",
        image: img("photo-1470229722913-7c0e2dbbafd3"),
      },
      {
        name: "Daytime event",
        price: "Custom",
        note: "Brand / launch",
        image: img("photo-1492684223066-81342ee5ff30"),
      },
    ],
    galleryLabel: "Atmosphere",
    galleryImages: [
      { caption: "Main floor", image: img("photo-1470229722913-7c0e2dbbafd3") },
      { caption: "Stage lights", image: img("photo-1514525253161-7a46d19cd819") },
      { caption: "Crowd energy", image: img("photo-1492684223066-81342ee5ff30") },
      { caption: "VIP lounge", image: img("photo-1566737236500-c8ac43014a67") },
      { caption: "Detail set", image: img("photo-1501281668745-f7f57925c3b4") },
      { caption: "Afterglow", image: img("photo-1429962714451-bb934ecdc4ec") },
    ],
  },
  nonprofit: {
    id: "nonprofit",
    label: "Nonprofit / cause",
    description: "Story-band cause layout with warm impact photography.",
    commerce: false,
    layoutStyle: "cause",
    premium: true,
    theme: {
      primary: "#0e7490",
      accent: "#f0f9ff",
      text: "#0c4a6e",
      muted: "#64748b",
    },
    tagline: "People first. Progress together.",
    hero: {
      headline: (name) => name,
      subheadline:
        "A clear home for your mission — who you help, how to join, and how supporters can take part.",
      cta: "Get involved",
      image: img("photo-1488521787991-ed7bbaae773c", 2000),
    },
    aboutImage: img("photo-1469571486292-0ba58a3f068b", 2000),
    contactImage: img("photo-1559027615-cd4628902d4a", 2000),
    aboutBody: (name) =>
      `${name} exists to create real change in the community. Share your mission, the people you serve, and how donations or volunteers help.`,
    menuLabel: "Ways to help",
    menuItems: [
      {
        name: "Volunteer",
        price: "Join",
        note: "Hands-on",
        image: img("photo-1559027615-cd4628902d4a"),
      },
      {
        name: "Donate",
        price: "Any amount",
        note: "Fuel the work",
        image: img("photo-1532629345422-7515f3d16bb6"),
      },
      {
        name: "Partner",
        price: "Talk to us",
        note: "Orgs & sponsors",
        image: img("photo-1469571486292-0ba58a3f068b"),
      },
    ],
    galleryLabel: "Impact in pictures",
    galleryImages: [
      { caption: "Community day", image: img("photo-1488521787991-ed7bbaae773c") },
      { caption: "Volunteer crew", image: img("photo-1559027615-cd4628902d4a") },
      { caption: "Workshop circle", image: img("photo-1469571486292-0ba58a3f068b") },
      { caption: "Care packages", image: img("photo-1532629345422-7515f3d16bb6") },
      { caption: "Youth program", image: img("photo-1509062522246-3755977927d7") },
      { caption: "Shared meal", image: img("photo-1469571486292-0ba58a3f068b") },
    ],
  },
  company: {
    id: "company",
    label: "Company / landing",
    description: "Modern launch landing — alternating feature bands and crisp CTAs.",
    commerce: false,
    layoutStyle: "launch",
    premium: true,
    theme: {
      primary: "#0891b2",
      accent: "#020617",
      text: "#e2e8f0",
      muted: "#94a3b8",
    },
    tagline: "Built for what’s next",
    hero: {
      headline: (name) => name,
      subheadline:
        "A sharp single-page home for your product or company — clear offer, proof moments, and a direct contact path.",
      cta: "Talk to us",
      image: img("photo-1497366216548-37526070297c", 2000),
    },
    aboutImage: img("photo-1522071820081-009f0129c71c", 2000),
    contactImage: img("photo-1556761175-5973dc0f32e7", 2000),
    aboutBody: (name) =>
      `${name} helps teams move faster with less friction. Use this space for your product story, values, and who you build for.`,
    menuLabel: "What we offer",
    menuItems: [
      {
        name: "Core product",
        price: "Demo",
        note: "Start here",
        image: img("photo-1460925895917-afdab827c52f"),
      },
      {
        name: "Implementation",
        price: "Custom",
        note: "Guided setup",
        image: img("photo-1552664730-d307ca884978"),
      },
      {
        name: "Support plan",
        price: "Monthly",
        note: "Ongoing",
        image: img("photo-1600880292203-757bb62b4baf"),
      },
    ],
    galleryLabel: "Product & team",
    galleryImages: [
      { caption: "Workspace", image: img("photo-1497366216548-37526070297c") },
      { caption: "Team huddle", image: img("photo-1522071820081-009f0129c71c") },
      { caption: "Product screen", image: img("photo-1460925895917-afdab827c52f") },
      { caption: "Workshop", image: img("photo-1552664730-d307ca884978") },
      { caption: "Client call", image: img("photo-1600880292203-757bb62b4baf") },
      { caption: "Launch board", image: img("photo-1454165804606-c3d57bc86b40") },
    ],
  },
  perfume: {
    id: "perfume",
    label: "Perfume / fragrance",
    description: "Premium atelier layout — dark champagne tones and scent-story sections.",
    commerce: false,
    layoutStyle: "atelier",
    premium: true,
    theme: {
      primary: "#c4a574",
      accent: "#0c0a09",
      text: "#f5f0e8",
      muted: "#a8a29e",
    },
    tagline: "Scent as signature",
    hero: {
      headline: (name) => name,
      subheadline:
        "Discover refined fragrances crafted for lasting presence — explore the collection or book a private scent consultation.",
      cta: "Explore scents",
      image: img("photo-1774682060992-46c7e9f2e50b", 2000),
    },
    aboutImage: img("photo-1774682060910-ba9a26f958ad", 2000),
    contactImage: img("photo-1557170334-a9632e77c6e4", 2000),
    aboutBody: (name) =>
      `${name} is a fragrance house for those who choose scent with intention. Share your craft story, signature notes, and how clients discover their next bottle.`,
    menuLabel: "Collection",
    menuItems: [
      {
        name: "Noir Velvet",
        price: "$148",
        note: "Amber · oud · soft musk",
        image: img("photo-1595425970377-c9703cf48b6d"),
      },
      {
        name: "Citrus Atelier",
        price: "$128",
        note: "Bergamot · neroli · cedar",
        image: img("photo-1547887538-e3a2f32cb1cc"),
      },
      {
        name: "Silk Garden",
        price: "$158",
        note: "Rose · iris · white tea",
        image: img("photo-1571875257727-256c39da42af"),
      },
    ],
    galleryLabel: "Mood & craft",
    galleryImages: [
      { caption: "Glass on dark", image: img("photo-1774682060992-46c7e9f2e50b") },
      { caption: "Quiet bottle", image: img("photo-1774682060910-ba9a26f958ad") },
      { caption: "Soft gold", image: img("photo-1595425970377-c9703cf48b6d") },
      { caption: "Evening pour", image: img("photo-1557170334-a9632e77c6e4") },
      { caption: "Studio light", image: img("photo-1547887538-e3a2f32cb1cc") },
      { caption: "Signature set", image: img("photo-1585386959984-a4155224a1ad") },
    ],
  },
  cleaning: {
    id: "cleaning",
    label: "Cleaning company",
    description: "Bright service layout — split hero and tidy package cards.",
    commerce: false,
    layoutStyle: "fresh",
    premium: true,
    theme: {
      primary: "#0f766e",
      accent: "#f3fbf7",
      text: "#14332c",
      muted: "#5f7a72",
    },
    tagline: "A cleaner home, on a schedule you can trust",
    hero: {
      headline: (name) => name,
      subheadline:
        "Recurring house cleaning, deep cleans, and move-out service. Book a visit and come home to a fresh house.",
      cta: "See packages",
      image: img("photo-1581578731548-c64695cc6952", 2000),
    },
    aboutImage: img("photo-1527515545081-5db817172677", 2000),
    contactImage: img("photo-1563453392212-326f5e854473", 2000),
    aboutBody: (name) =>
      `${name} cleans homes with a consistent checklist, insured teams, and the same crew when we can. Tell customers which neighborhoods you cover and what a first visit includes.`,
    menuLabel: "Packages",
    menuItems: [
      {
        name: "Recurring clean",
        price: "From $129",
        note: "Weekly or biweekly",
        image: img("photo-1581578731548-c64695cc6952"),
      },
      {
        name: "Deep clean",
        price: "From $249",
        note: "Kitchens & baths",
        image: img("photo-1584622650111-993a426fbf0a"),
      },
      {
        name: "Move-out clean",
        price: "From $329",
        note: "Empty-home detail",
        image: img("photo-1527515545081-5db817172677"),
      },
    ],
    galleryLabel: "Before you walk in",
    galleryImages: [
      { caption: "Kitchen reset", image: img("photo-1556911220-e15b29be8c8f") },
      { caption: "Bath detail", image: img("photo-1584622650111-993a426fbf0a") },
      { caption: "Living room", image: img("photo-1581578731548-c64695cc6952") },
      { caption: "Supplies", image: img("photo-1563453392212-326f5e854473") },
      { caption: "Fresh linens", image: img("photo-1527515545081-5db817172677") },
      { caption: "Ready for guests", image: img("photo-1505691938895-1758d7feb511") },
    ],
  },
  roofing: {
    id: "roofing",
    label: "Roofing contractor",
    description: "Storm-ready layout — full-bleed house photo and a job list.",
    commerce: false,
    layoutStyle: "pitch",
    premium: true,
    theme: {
      primary: "#ea580c",
      accent: "#1c1410",
      text: "#faf7f2",
      muted: "#d6d3d1",
    },
    tagline: "Roofs built for the next storm",
    hero: {
      headline: (name) => name,
      subheadline:
        "Repairs, replacements, and storm inspections. We show up, explain the damage, and leave a roof that holds.",
      cta: "Request an inspection",
      image: img("photo-1600585154340-be6161a56a0c", 2000),
    },
    aboutImage: img("photo-1600047509807-ba8f99d2cdbc", 2000),
    contactImage: img("photo-1570129477492-45c003edd2be", 2000),
    aboutBody: (name) =>
      `${name} replaces and repairs residential roofs. Share your service area, the materials you install, and how fast you can get on a roof after a storm.`,
    menuLabel: "Services",
    menuItems: [
      {
        name: "Storm inspection",
        price: "Free estimate",
        note: "Same-week visits",
        image: img("photo-1600585154340-be6161a56a0c"),
      },
      {
        name: "Shingle replacement",
        price: "Custom",
        note: "Full tear-off",
        image: img("photo-1564013799919-ab600027ffc6"),
      },
      {
        name: "Leak repair",
        price: "From $350",
        note: "Flashing & vents",
        image: img("photo-1600047509807-ba8f99d2cdbc"),
      },
    ],
    galleryLabel: "Recent roofs",
    galleryImages: [
      { caption: "New architectural shingles", image: img("photo-1600585154340-be6161a56a0c") },
      { caption: "Street-facing elevation", image: img("photo-1570129477492-45c003edd2be") },
      { caption: "Modern replacement", image: img("photo-1564013799919-ab600027ffc6") },
      { caption: "Evening facade", image: img("photo-1600047509807-ba8f99d2cdbc") },
      { caption: "Quiet suburb", image: img("photo-1600566753190-17f0baa2a6c3") },
      { caption: "Finished detail", image: img("photo-1600596542815-ffad4c1539a9") },
    ],
  },
  plumber: {
    id: "plumber",
    label: "Plumber",
    description: "Split navy layout — photo on the left, service cards on the right.",
    commerce: false,
    layoutStyle: "pipe",
    premium: true,
    theme: {
      primary: "#38bdf8",
      accent: "#0c1929",
      text: "#e8f1f8",
      muted: "#94a3b8",
    },
    tagline: "When the water will not wait",
    hero: {
      headline: (name) => name,
      subheadline:
        "Leaks, water heaters, and drain backups. Call for a clear price before we start the work.",
      cta: "View services",
      image: img("photo-1607472586893-edb57bdc0e39", 2000),
    },
    aboutImage: img("photo-1585704032915-c3400ca199e7", 2000),
    contactImage: img("photo-1504328345606-18bbc8c9d7d1", 2000),
    aboutBody: (name) =>
      `${name} handles emergency calls and planned replacements. Tell customers your hours, license, and the towns you reach the same day.`,
    menuLabel: "Services",
    menuItems: [
      {
        name: "Emergency leak",
        price: "Call-out",
        note: "Same day",
        image: img("photo-1585704032915-c3400ca199e7"),
      },
      {
        name: "Water heater",
        price: "From $1,150",
        note: "Tank or tankless",
        image: img("photo-1607472586893-edb57bdc0e39"),
      },
      {
        name: "Drain clearing",
        price: "From $189",
        note: "Kitchen & bath",
        image: img("photo-1504328345606-18bbc8c9d7d1"),
      },
    ],
    galleryLabel: "On the job",
    galleryImages: [
      { caption: "Under the sink", image: img("photo-1585704032915-c3400ca199e7") },
      { caption: "Service call", image: img("photo-1607472586893-edb57bdc0e39") },
      { caption: "Tools ready", image: img("photo-1504328345606-18bbc8c9d7d1") },
      { caption: "Fixture install", image: img("photo-1584622650111-993a426fbf0a") },
      { caption: "Van stocked", image: img("photo-1581092918056-0c4c3acd3789") },
      { caption: "Finished bath", image: img("photo-1552321554-5fefe8c9ef14") },
    ],
  },
  law: {
    id: "law",
    label: "Law firm",
    description: "Quiet counsel layout — centered serif type and a formal practice list.",
    commerce: false,
    layoutStyle: "counsel",
    premium: true,
    theme: {
      primary: "#8a6a32",
      accent: "#f6f1e7",
      text: "#1c1917",
      muted: "#78716c",
    },
    tagline: "Clear advice. Steady representation.",
    hero: {
      headline: (name) => name,
      subheadline:
        "A local practice for families and small businesses. Tell us what happened — we will tell you what comes next.",
      cta: "Request a consultation",
      image: img("photo-1589829545856-d10d557cf95f", 2000),
    },
    aboutImage: img("photo-1521587760476-6c12a4b040da", 2000),
    contactImage: img("photo-1450101499163-c8848c66ca85", 2000),
    aboutBody: (name) =>
      `${name} advises clients who want a direct answer and a plan. Share the matters you handle, the courts you appear in, and how a first conversation works.`,
    menuLabel: "Practice areas",
    menuItems: [
      {
        name: "Family law",
        price: "Consultation",
        note: "Divorce & custody",
        image: img("photo-1450101499163-c8848c66ca85"),
      },
      {
        name: "Estate planning",
        price: "Flat fee",
        note: "Wills & trusts",
        image: img("photo-1521587760476-6c12a4b040da"),
      },
      {
        name: "Business counsel",
        price: "Retainer",
        note: "Contracts & disputes",
        image: img("photo-1589829545856-d10d557cf95f"),
      },
    ],
    galleryLabel: "The practice",
    galleryImages: [
      { caption: "Chambers", image: img("photo-1521587760476-6c12a4b040da") },
      { caption: "Case files", image: img("photo-1589829545856-d10d557cf95f") },
      { caption: "Client meeting", image: img("photo-1450101499163-c8848c66ca85") },
      { caption: "Library", image: img("photo-1505664194779-8beaceb93744") },
      { caption: "Quiet office", image: img("photo-1497366216548-37526070297c") },
      { caption: "Conference", image: img("photo-1521737711867-e3b97375f902") },
    ],
  },
  hvac: {
    id: "hvac",
    label: "HVAC company",
    description: "Stacked climate layout — headline first, then the crew photo and service columns.",
    commerce: false,
    layoutStyle: "climate",
    premium: true,
    theme: {
      primary: "#22d3ee",
      accent: "#0f172a",
      text: "#e2e8f0",
      muted: "#94a3b8",
    },
    tagline: "Heat, air, and a crew that calls you back",
    hero: {
      headline: (name) => name,
      subheadline:
        "Installs, seasonal tune-ups, and no-cool emergencies. We quote the repair before we open the unit.",
      cta: "Book a tune-up",
      image: img("photo-1581094794329-c8112a89af12", 2000),
    },
    aboutImage: img("photo-1621905252507-b35492cc74b4", 2000),
    contactImage: img("photo-1581091226825-a6a2a5aee158", 2000),
    aboutBody: (name) =>
      `${name} keeps homes comfortable through the hot season and the cold one. Share your brands, maintenance plans, and how same-day service works.`,
    menuLabel: "Services",
    menuItems: [
      {
        name: "No-cool repair",
        price: "Diagnostic",
        note: "Same day",
        image: img("photo-1581094794329-c8112a89af12"),
      },
      {
        name: "System replacement",
        price: "Custom",
        note: "Heat pump & AC",
        image: img("photo-1621905252507-b35492cc74b4"),
      },
      {
        name: "Seasonal tune-up",
        price: "From $129",
        note: "Spring & fall",
        image: img("photo-1581092918056-0c4c3acd3789"),
      },
    ],
    galleryLabel: "In the field",
    galleryImages: [
      { caption: "Service tech", image: img("photo-1581094794329-c8112a89af12") },
      { caption: "Panel work", image: img("photo-1621905252507-b35492cc74b4") },
      { caption: "Install day", image: img("photo-1581092918056-0c4c3acd3789") },
      { caption: "Equipment", image: img("photo-1504328345606-18bbc8c9d7d1") },
      { caption: "Crew", image: img("photo-1581091226825-a6a2a5aee158") },
      { caption: "Finished install", image: img("photo-1558611848-73f7eb4001a1") },
    ],
  },
  auto: {
    id: "auto",
    label: "Auto repair",
    description: "Shop-floor layout — oversized type over the bay and photo service cards.",
    commerce: false,
    layoutStyle: "garage",
    premium: true,
    theme: {
      primary: "#ef4444",
      accent: "#09090b",
      text: "#fafafa",
      muted: "#a1a1aa",
    },
    tagline: "Honest repairs. Keys back when we said.",
    hero: {
      headline: (name) => name,
      subheadline:
        "Brakes, diagnostics, and the maintenance that keeps a daily driver on the road. You approve the work before we turn a wrench.",
      cta: "See the shop menu",
      image: img("photo-1486262715619-67b85e0b08d3", 2000),
    },
    aboutImage: img("photo-1487754180451-c456f719a1fc", 2000),
    contactImage: img("photo-1492144534655-ae79c964c9d7", 2000),
    aboutBody: (name) =>
      `${name} is an independent shop. Tell drivers which makes you service, whether you offer loaner cars, and how you explain a repair.`,
    menuLabel: "Shop services",
    menuItems: [
      {
        name: "Diagnostics",
        price: "From $129",
        note: "Check-engine light",
        image: img("photo-1486262715619-67b85e0b08d3"),
      },
      {
        name: "Brakes",
        price: "From $249",
        note: "Pads & rotors",
        image: img("photo-1487754180451-c456f719a1fc"),
      },
      {
        name: "Oil & inspection",
        price: "From $79",
        note: "Most cars",
        image: img("photo-1492144534655-ae79c964c9d7"),
      },
    ],
    galleryLabel: "In the bay",
    galleryImages: [
      { caption: "Lift", image: img("photo-1486262715619-67b85e0b08d3") },
      { caption: "Engine bay", image: img("photo-1487754180451-c456f719a1fc") },
      { caption: "On the road", image: img("photo-1492144534655-ae79c964c9d7") },
      { caption: "Detail", image: img("photo-1503376780353-7e6692767b70") },
      { caption: "Waiting room cars", image: img("photo-1493238792000-8113da705763") },
      { caption: "Keys", image: img("photo-1489824904134-891ab64532f1") },
    ],
  },
  construction: {
    id: "construction",
    label: "Construction company",
    description: "Jobsite layout — photo, a caption bar, and numbered scopes of work.",
    commerce: false,
    layoutStyle: "build",
    premium: true,
    theme: {
      primary: "#facc15",
      accent: "#292524",
      text: "#fafaf9",
      muted: "#d6d3d1",
    },
    tagline: "From permit to punch list",
    hero: {
      headline: (name) => name,
      subheadline:
        "Remodels, additions, and ground-up builds. One superintendent, a written scope, and a schedule you can follow.",
      cta: "Start a project",
      image: img("photo-1503387762-592deb58ef4e", 2000),
    },
    aboutImage: img("photo-1541888946425-d81bb19240f5", 2000),
    contactImage: img("photo-1504307651254-35680f356dfd", 2000),
    aboutBody: (name) =>
      `${name} builds and remodels for homeowners who want the job run in the open. Share the project sizes you take and how bidding works.`,
    menuLabel: "What we build",
    menuItems: [
      {
        name: "Kitchen remodel",
        price: "Custom",
        note: "Design through install",
        image: img("photo-1556912173-46c336c7fd55"),
      },
      {
        name: "Home addition",
        price: "Custom",
        note: "Permit included",
        image: img("photo-1503387762-592deb58ef4e"),
      },
      {
        name: "New construction",
        price: "Bid",
        note: "Ground-up homes",
        image: img("photo-1541888946425-d81bb19240f5"),
      },
    ],
    galleryLabel: "Jobsites",
    galleryImages: [
      { caption: "Framing", image: img("photo-1503387762-592deb58ef4e") },
      { caption: "Crew", image: img("photo-1504307651254-35680f356dfd") },
      { caption: "Structure", image: img("photo-1541888946425-d81bb19240f5") },
      { caption: "Interior", image: img("photo-1556912173-46c336c7fd55") },
      { caption: "Exterior", image: img("photo-1600585154340-be6161a56a0c") },
      { caption: "Finished room", image: img("photo-1600210492486-724fe5c67fb0") },
    ],
  },
  webstudio: {
    id: "webstudio",
    label: "Website portfolio",
    description: "Studio layout — profile portrait and case-study rows for sites you have shipped.",
    commerce: false,
    layoutStyle: "studio",
    premium: true,
    theme: {
      primary: "#4f46e5",
      accent: "#fafafa",
      text: "#18181b",
      muted: "#71717a",
    },
    tagline: "Websites for local businesses",
    hero: {
      headline: (name) => name,
      subheadline:
        "I design and launch websites for shops, trades, and professional firms. Here is a short list of recent work.",
      cta: "View case studies",
      image:
        "https://images.unsplash.com/photo-1556157382-97eda2d62296?auto=format&fit=crop&w=1200&h=1500&q=85",
    },
    aboutImage: img("photo-1498050108023-c5249f4df085", 2000),
    contactImage: img("photo-1460925895917-afdab827c52f", 2000),
    aboutBody: (name) =>
      `${name} builds marketing sites that are easy for an owner to edit. Share how you start a project, what is included, and the kinds of businesses you like to work with.`,
    menuLabel: "Selected sites",
    menuItems: [
      {
        name: "Northside Dental",
        price: "2026",
        note: "Clinic site",
        image: img("photo-1460925895917-afdab827c52f"),
      },
      {
        name: "Harbor Homes",
        price: "2026",
        note: "Property listings",
        image: img("photo-1467232004584-a241de8bcf5d"),
      },
      {
        name: "Cedar Table",
        price: "2025",
        note: "Restaurant menu",
        image: img("photo-1498050108023-c5249f4df085"),
      },
    ],
    galleryLabel: "Screens & process",
    galleryImages: [
      { caption: "Homepage", image: img("photo-1460925895917-afdab827c52f") },
      { caption: "Mobile layout", image: img("photo-1512941937669-90a1b58e7e9c") },
      { caption: "Editor", image: img("photo-1498050108023-c5249f4df085") },
      { caption: "Launch day", image: img("photo-1467232004584-a241de8bcf5d") },
      { caption: "Brand page", image: img("photo-1547658719-da2b51169166") },
      { caption: "Desk", image: img("photo-1497215728101-856f4ea42174") },
    ],
  },
  other: {
    id: "other",
    label: "Other / general",
    description: "Full-bleed photo scroll — a stylish all-purpose starter.",
    commerce: false,
    layoutStyle: "bleed",
    theme: {
      primary: "#14532d",
      accent: "#0a1410",
      text: "#14201c",
      muted: "#5c6b64",
    },
    tagline: "Welcome — we are glad you are here",
    hero: {
      headline: (name) => name,
      subheadline:
        "A simple, beautiful place online where customers learn what you offer and how to reach you.",
      cta: "Contact us",
      image: img("photo-1497366811353-6870744d04b2", 2000),
    },
    aboutImage: img("photo-1522071820081-009f0129c71c", 2000),
    contactImage: img("photo-1423666639041-f56000c27a9a", 2000),
    aboutBody: (name) =>
      `Tell your story here. Share what makes ${name} special, how long you have served customers, and why people trust you.`,
    menuLabel: "Highlights",
    menuItems: [
      {
        name: "What we offer",
        price: "",
        note: "Add details",
        image: img("photo-1497366216548-37526070297c"),
      },
      {
        name: "Why choose us",
        price: "",
        note: "Add details",
        image: img("photo-1522071820081-009f0129c71c"),
      },
      {
        name: "Get started",
        price: "",
        note: "Contact",
        image: img("photo-1423666639041-f56000c27a9a"),
      },
    ],
    galleryLabel: "Moments",
    galleryImages: [
      { caption: "Our space", image: img("photo-1497366811353-6870744d04b2") },
      { caption: "People first", image: img("photo-1522071820081-009f0129c71c") },
      { caption: "Everyday work", image: img("photo-1497366216548-37526070297c") },
      { caption: "Details matter", image: img("photo-1486312338219-ce68d2c6f44d") },
      { caption: "Community", image: img("photo-1529156069898-49953e39b3ac") },
      { caption: "Say hello", image: img("photo-1423666639041-f56000c27a9a") },
    ],
  },
  ...VERTICAL_CATALOG,
};

export function resolveTemplateId(templateOrBusinessType) {
  const key = String(templateOrBusinessType || "other").toLowerCase().trim();
  if (TEMPLATE_CATALOG[key]) return key;
  return BUSINESS_TYPE_TO_TEMPLATE[key] || "other";
}

export function getTemplate(templateOrBusinessType) {
  return TEMPLATE_CATALOG[resolveTemplateId(templateOrBusinessType)] || TEMPLATE_CATALOG.other;
}

export function getLayoutStyle(templateOrBusinessType) {
  return getTemplate(templateOrBusinessType).layoutStyle || "bleed";
}

export function listTemplates() {
  return TEMPLATE_IDS.map((id) => {
    const t = TEMPLATE_CATALOG[id];
    const category = CATEGORY_BY_TEMPLATE[id];
    return {
      id: t.id,
      label: t.label,
      description: t.description,
      commerce: t.commerce,
      dineOs: Boolean(t.dineOs),
      premium: Boolean(t.premium),
      layoutStyle: t.layoutStyle,
      theme: t.theme,
      heroImage: typeof t.hero?.image === "string" ? t.hero.image : "",
      tagline: t.tagline,
      category: category?.id || "general",
      categoryLabel: category?.label || "General",
      sampleName: t.sampleName || "",
    };
  });
}

export function listTemplateCategories() {
  const templates = listTemplates();
  return TEMPLATE_CATEGORIES.map((category) => ({
    id: category.id,
    label: category.label,
    templates: templates.filter((template) => template.category === category.id),
  })).filter((category) => category.templates.length > 0);
}
