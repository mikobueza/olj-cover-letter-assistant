export interface SampleJobPosting {
  id: string;
  category:
    | 'General Virtual Assistant'
    | 'Data Entry Specialist'
    | 'Lead Generation Specialist'
    | 'Research Assistant'
    | 'Administrative Assistant';
  title: string;
  company: string;
  posting: string;
}

export const SAMPLE_JOB_POSTINGS: SampleJobPosting[] = [
  {
    id: 'sample-va',
    category: 'General Virtual Assistant',
    title: 'General Virtual Assistant for Growing E-Commerce Operations',
    company: 'Harborline Home Goods (US)',
    posting: `Job Title: General Virtual Assistant (Full-Time, Remote)
Company: Harborline Home Goods
Salary: $700 - $900 / month depending on experience
Hours: 40 hrs/week, overlapping 4 hours with US Eastern Time (EST)

We are a small US-based e-commerce brand looking for a dependable, organized General Virtual Assistant to help keep our daily operations running smoothly.

Primary Responsibilities:
- Manage and organize supplier spreadsheets, inventory logs, and order tracking sheets in Google Sheets and Microsoft Excel.
- Conduct online product and vendor research and summarize findings in clear written briefs.
- Coordinate routine administrative tasks, SOP documentation updates, and inbox/calendar triage.
- Verify product listing details and flag discrepancies before updates go live.

Required Qualifications:
- Strong attention to detail and proven ability to organize data accurately.
- Proficiency in Microsoft Excel / Google Sheets and standard digital productivity tools.
- Clear, reliable written English communication.
- Self-directed and comfortable documenting processes.

Preferred (Nice to Have):
- Experience supporting US remote teams or e-commerce operations.
- Familiarity with Notion or Trello.

To Apply:
Include the word "HARBOR" in the first sentence of your message and briefly explain how your background prepares you for organized spreadsheet and administrative support.`,
  },
  {
    id: 'sample-data-entry',
    category: 'Data Entry Specialist',
    title: 'Detail-Oriented Data Entry & Validation Specialist',
    company: 'ClearLedger Property Services (Australia)',
    posting: `Job Title: Data Entry & Spreadsheet Validation Specialist
Company: ClearLedger Property Services
Compensation: $5.50 - $6.50 USD / hour (Part-Time, 25 hrs/week, flexible AEST overlap)

ClearLedger Property Services manages property inspection records across regional Australia. We need a careful Data Entry Specialist to clean, validate, and transfer inspection records into our master Excel workbooks.

Responsibilities:
- Accurately transcribe field inspection notes, property coordinates, and image logs into structured Excel templates.
- Cross-check records for duplicates, missing fields, and formatting errors.
- Organize geotagged photo references and verify site location entries using Google Earth when addresses are unclear.
- Produce weekly summary counts of validated vs. flagged records.

Requirements:
- Fast, accurate typing (minimum 45 WPM with 95%+ accuracy).
- Solid Microsoft Excel skills (sorting, filtering, data validation, basic formulas).
- Demonstrated experience handling structured data or field validation records.

Preferred:
- Familiarity with Google Earth or geographic/site data.
- Formal training in data management or analytics.

How to Apply:
Please share your verified typing speed/accuracy and relevant experience working with spreadsheets and data validation.`,
  },
  {
    id: 'sample-lead-gen',
    category: 'Lead Generation Specialist',
    title: 'B2B Lead Generation & Prospect List Researcher',
    company: 'SummitField SaaS Advisory (Canada)',
    posting: `Job Title: Lead Generation Specialist (B2B Prospecting)
Company: SummitField SaaS Advisory
Pay: $650 / month + performance bonus
Schedule: Full-Time, flexible hours (async-friendly, Slack check-ins)

We help B2B software founders build targeted outbound pipelines. We are hiring a meticulous Lead Generation Specialist to research prospects and maintain clean CRM-ready lists.

What You Will Do:
- Research target companies across specific industries using Google Search, LinkedIn, and public business directories.
- Identify decision-makers (Founders, Operations Leads, Directors) and verify publicly listed contact details.
- Log and categorize leads in Google Sheets/Excel with zero duplicate entries and clean formatting.
- Validate company size, website status, and location data before handing lists to our sales team.

Must-Have Skills:
- Strong internet research and information-gathering discipline.
- Intermediate Microsoft Excel / Google Sheets proficiency.
- High accuracy and patience for repetitive verification tasks.
- Clear written English updates.

Nice to Have:
- 1+ year of prior B2B lead generation or HubSpot/Apollo experience.

Application Note:
If you don't have direct B2B lead-gen job titles, tell us honestly what research and structured data experience you DO have that transfers to building clean prospect lists.`,
  },
  {
    id: 'sample-research',
    category: 'Research Assistant',
    title: 'Remote Research & Technical Documentation Assistant',
    company: 'GreenGrid Agri-Consulting (UK)',
    posting: `Job Title: Remote Research & Documentation Assistant
Company: GreenGrid Agri-Consulting
Salary: $800 - $1,000 / month
Working Hours: 30-40 hrs/week, some overlap with UK GMT

GreenGrid Agri-Consulting advises sustainable farming and land-use initiatives. We are looking for an analytical Research Assistant to gather, verify, and document technical and geographic information.

Key Duties:
- Conduct structured online research on agricultural machinery, irrigation practices, crop zones, and regional land-use data.
- Organize collected datasets in Excel and prepare clean, well-cited technical summaries.
- Assist with mapping site boundaries and reviewing geotagged field imagery in Google Earth.
- Maintain organized research folders and documentation templates.

Required Qualifications:
- Bachelor's degree in Agriculture, Agricultural Engineering, Environmental Science, or a related technical field.
- Experience with field/site validation, geographic data, or Google Earth.
- Strong Microsoft Excel and technical documentation skills.

Preferred:
- Data analytics coursework (e.g., Google Data Analytics or Excel analytics).
- Professional licensure or government/institutional project experience.

To Apply:
Briefly summarize your relevant degree, technical background, and any experience with geographic data or agricultural documentation.`,
  },
  {
    id: 'sample-admin',
    category: 'Administrative Assistant',
    title: 'Operations & Administrative Assistant',
    company: 'NorthStar Logistics Partners (US)',
    posting: `Job Title: Operations & Administrative Assistant
Company: NorthStar Logistics Partners
Rate: $6.00 - $7.50 / hour (40 hrs/week, 8am - 5pm US Central Time)

NorthStar Logistics Partners coordinates regional freight and warehouse schedules across the Midwest. We need a reliable Administrative Assistant to support our operations managers.

Responsibilities:
- Maintain daily dispatch logs, carrier compliance spreadsheets, and driver documentation.
- Coordinate schedules, follow up on missing paperwork, and update internal trackers.
- Prepare weekly operational status reports in Excel.
- Support ad-hoc research and vendor verification tasks.

Requirements:
- 2+ years of administrative coordination or office operations experience.
- Strong Microsoft Excel and digital productivity skills.
- Excellent written English and ability to work US Central Time hours.
- High reliability and strong documentation habits.

Preferred:
- Experience in US logistics or supply chain operations.

Instructions:
Confirm your availability for US Central Time hours and explain how your administrative and spreadsheet experience fits this role.`,
  },
];
