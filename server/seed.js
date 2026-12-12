export const PROCESSES = [
  { code: 'CS', name: 'Customer Support' },
  { code: 'ACC', name: 'Abandoned Cart Conversions' },
  { code: 'Retention', name: 'Retention' },
  { code: 'NDR', name: 'Non-Delivery Report Management' },
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatYM(year, month1) {
  return `${year}-${pad2(month1)}`;
}

function getRelativeMonths() {
  const now = new Date();
  const y1 = now.getFullYear();
  const m1 = now.getMonth() + 1;
  const nextDate = new Date(y1, m1, 1);
  const y2 = nextDate.getFullYear();
  const m2 = nextDate.getMonth() + 1;
  return {
    currYear: y1,
    currMonth: m1,
    currYM: formatYM(y1, m1),
    nextYear: y2,
    nextMonth: m2,
    nextYM: formatYM(y2, m2),
  };
}

export function createSeedData() {
  const { currYear, currMonth, currYM, nextYear, nextMonth, nextYM } = getRelativeMonths();

  const pods = [
    { id: 'pod-1', name: 'Pod Alpha (Beauty & Wellness)', podLeadId: 'emp-1' },
    { id: 'pod-2', name: 'Pod Beta (Fashion & Lifestyle)', podLeadId: 'emp-10' },
    { id: 'pod-3', name: 'Pod Gamma (Electronics & Home)', podLeadId: 'emp-19' },
    { id: 'pod-4', name: 'Pod Delta (Food & Nutrition)', podLeadId: 'emp-27' },
  ];

  const names = [
    // Pod 1 (9 employees: emp-1..emp-9)
    ['Aarav Sharma', 'Pod Lead', ['CS', 'ACC', 'Retention', 'NDR'], 0],
    ['Priya Nair', 'Senior Associate', ['CS', 'Retention'], 0],
    ['Rohan Mehta', 'Operations Associate', ['CS', 'ACC'], 0],
    ['Sneha Iyer', 'Operations Associate', ['CS', 'NDR'], 6],
    ['Vikram Joshi', 'Operations Associate', ['CS', 'ACC', 'NDR'], 0],
    ['Ananya Verma', 'Senior Associate', ['CS', 'Retention', 'ACC'], 3],
    ['Kabir Malhotra', 'Operations Associate', ['CS', 'NDR'], 0],
    ['Meera Kulkarni', 'Operations Associate', ['CS', 'ACC', 'Retention'], 2],
    ['Siddharth Rao', 'Operations Associate', ['CS', 'NDR', 'ACC'], 0],
    // Pod 2 (9 employees: emp-10..emp-18)
    ['Divya Menon', 'Pod Lead', ['CS', 'ACC', 'Retention', 'NDR'], 0],
    ['Arjun Reddy', 'Senior Associate', ['CS', 'ACC'], 0],
    ['Neha Kapoor', 'Operations Associate', ['CS', 'Retention'], 0],
    ['Karan Malhotra', 'Operations Associate', ['CS', 'NDR'], 5],
    ['Pooja Desai', 'Operations Associate', ['CS', 'ACC', 'NDR'], 0],
    ['Rahul Gupta', 'Senior Associate', ['CS', 'Retention'], 0],
    ['Ishita Bose', 'Operations Associate', ['CS', 'ACC'], 1],
    ['Nikhil Jain', 'Operations Associate', ['CS', 'NDR', 'Retention'], 0],
    ['Tanya Chatterjee', 'Operations Associate', ['CS', 'ACC', 'NDR'], 4],
    // Pod 3 (8 employees: emp-19..emp-26)
    ['Manish Tiwari', 'Pod Lead', ['CS', 'ACC', 'Retention', 'NDR'], 0],
    ['Riya Saxena', 'Senior Associate', ['CS', 'NDR'], 0],
    ['Aditya Kumar', 'Operations Associate', ['CS', 'ACC'], 0],
    ['Kriti Agarwal', 'Operations Associate', ['CS', 'Retention', 'CS'], 6],
    ['Varun Pillai', 'Operations Associate', ['CS', 'NDR', 'ACC'], 0],
    ['Shruti Hegde', 'Senior Associate', ['CS', 'ACC', 'Retention'], 2],
    ['Deepak Chauhan', 'Operations Associate', ['CS', 'NDR'], 0],
    ['Nandini Sen', 'Operations Associate', ['CS', 'ACC', 'NDR'], 0],
    // Pod 4 (8 employees: emp-27..emp-34)
    ['Gaurav Bansal', 'Pod Lead', ['CS', 'ACC', 'Retention', 'NDR'], 0],
    ['Swati Mishra', 'Senior Associate', ['CS', 'Retention'], 0],
    ['Harsh Vardhan', 'Operations Associate', ['CS', 'ACC'], 0],
    ['Simran Kaur', 'Operations Associate', ['CS', 'NDR'], 0],
    ['Yash Patel', 'Operations Associate', ['CS', 'ACC', 'Retention'], 3],
    ['Aditi Kulkarni', 'Senior Associate', ['CS', 'NDR', 'ACC'], 0],
    ['Pranav Nair', 'Operations Associate', ['CS', 'CS', 'Retention'], 0],
    ['Kavya Krishnan', 'Operations Associate', ['CS', 'ACC', 'NDR'], 1],
  ];

  const employees = names.map(([name, role, skills, preferredOffDay], idx) => {
    const num = idx + 1;
    const podId = num <= 9 ? 'pod-1' : num <= 18 ? 'pod-2' : num <= 26 ? 'pod-3' : 'pod-4';
    const slug = name.toLowerCase().replace(/[^a-z]+/g, '.');
    return {
      id: `emp-${num}`,
      name,
      email: `${slug}@d2cops.in`,
      podId,
      role,
      skills: [...new Set(skills)],
      weeklyOffCount: 1,
      preferredOffDay,
      isActive: true,
    };
  });

  const makeProc = (processCode, minW = 1, minWe = 1, minH = 1, override = null) => ({
    processCode,
    operatingRuleOverride: override,
    minStaffWeekday: minW,
    minStaffWeekend: minWe,
    minStaffHoliday: minH,
  });

  // 20 Brands: 16 single-resource (80%) + 4 multi-employee (20%)
  const brands = [
    // Pod 1: 4 single + 1 multi (different processes + mixed calendars)
    {
      id: 'brand-1',
      name: 'GlowAura Skincare',
      podId: 'pod-1',
      defaultOperatingRule: '365_DAYS',
      processes: [makeProc('CS', 1, 1, 1), makeProc('Retention', 1, 1, 1)],
    },
    {
      id: 'brand-2',
      name: 'VedaBotanics',
      podId: 'pod-1',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      processes: [makeProc('CS', 1, 0, 0), makeProc('ACC', 1, 0, 0)],
    },
    {
      id: 'brand-3',
      name: 'PureMist Haircare',
      podId: 'pod-1',
      defaultOperatingRule: 'DAILY_EXCEPT_HOLIDAYS',
      processes: [makeProc('CS', 1, 1, 0), makeProc('NDR', 1, 1, 0)],
    },
    {
      id: 'brand-4',
      name: 'ZenBath Co.',
      podId: 'pod-1',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      processes: [makeProc('CS', 1, 0, 0)],
    },
    {
      id: 'brand-5',
      name: 'LuxeDerma Labs',
      podId: 'pod-1',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      // Multi-employee, different processes & mixed calendars
      processes: [
        makeProc('CS', 1, 1, 1, '365_DAYS'),
        makeProc('ACC', 1, 0, 0, 'NO_SUNDAYS_AND_HOLIDAYS'),
        makeProc('NDR', 1, 0, 0, 'NO_SUNDAYS_AND_HOLIDAYS'),
      ],
    },

    // Pod 2: 4 single + 1 multi (shared CS process with 2 employees)
    {
      id: 'brand-6',
      name: 'UrbanWeave Apparel',
      podId: 'pod-2',
      defaultOperatingRule: '365_DAYS',
      processes: [makeProc('CS', 1, 1, 1), makeProc('ACC', 1, 1, 1)],
    },
    {
      id: 'brand-7',
      name: 'SoleCraft Sneakers',
      podId: 'pod-2',
      defaultOperatingRule: 'DAILY_EXCEPT_HOLIDAYS',
      processes: [makeProc('CS', 1, 1, 0), makeProc('NDR', 1, 1, 0)],
    },
    {
      id: 'brand-8',
      name: 'Linen & Loom',
      podId: 'pod-2',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      processes: [makeProc('CS', 1, 0, 0), makeProc('Retention', 1, 0, 0)],
    },
    {
      id: 'brand-9',
      name: 'KalaStudio Ethnic',
      podId: 'pod-2',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      processes: [makeProc('CS', 1, 0, 0)],
    },
    {
      id: 'brand-10',
      name: 'ThreadTheory D2C',
      podId: 'pod-2',
      defaultOperatingRule: '365_DAYS',
      // Multi-employee sharing CS (min 2 weekdays, min 1 weekend/holiday for staggered offs)
      processes: [makeProc('CS', 2, 1, 1), makeProc('Retention', 1, 1, 0, 'DAILY_EXCEPT_HOLIDAYS')],
    },

    // Pod 3: 4 single + 1 multi (different processes + mixed calendars)
    {
      id: 'brand-11',
      name: 'VoltEdge Audio',
      podId: 'pod-3',
      defaultOperatingRule: '365_DAYS',
      processes: [makeProc('CS', 1, 1, 1), makeProc('NDR', 1, 1, 1)],
    },
    {
      id: 'brand-12',
      name: 'NestSmart Home',
      podId: 'pod-3',
      defaultOperatingRule: 'DAILY_EXCEPT_HOLIDAYS',
      processes: [makeProc('CS', 1, 1, 0), makeProc('ACC', 1, 1, 0)],
    },
    {
      id: 'brand-13',
      name: 'BrewCraft Gear',
      podId: 'pod-3',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      processes: [makeProc('CS', 1, 0, 0)],
    },
    {
      id: 'brand-14',
      name: 'LumenDesk Studio',
      podId: 'pod-3',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      processes: [makeProc('CS', 1, 0, 0), makeProc('Retention', 1, 0, 0)],
    },
    {
      id: 'brand-15',
      name: 'PulseFit Wearables',
      podId: 'pod-3',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      // Multi-employee, different processes & mixed calendars
      processes: [
        makeProc('CS', 1, 1, 1, '365_DAYS'),
        makeProc('ACC', 1, 0, 0, 'NO_SUNDAYS_AND_HOLIDAYS'),
        makeProc('NDR', 1, 0, 0, 'NO_SUNDAYS_AND_HOLIDAYS'),
      ],
    },

    // Pod 4: 4 single + 1 multi (3 employees sharing CS for 7-day + weekday depth)
    {
      id: 'brand-16',
      name: 'NutriRoots Superfoods',
      podId: 'pod-4',
      defaultOperatingRule: 'DAILY_EXCEPT_HOLIDAYS',
      processes: [makeProc('CS', 1, 1, 0), makeProc('Retention', 1, 1, 0)],
    },
    {
      id: 'brand-17',
      name: 'RoastTheory Coffee',
      podId: 'pod-4',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      processes: [makeProc('CS', 1, 0, 0), makeProc('ACC', 1, 0, 0)],
    },
    {
      id: 'brand-18',
      name: 'PureGhee Farms',
      podId: 'pod-4',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      processes: [makeProc('CS', 1, 0, 0)],
    },
    {
      id: 'brand-19',
      name: 'MilletBites Co.',
      podId: 'pod-4',
      defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
      processes: [makeProc('CS', 1, 0, 0), makeProc('NDR', 1, 0, 0)],
    },
    {
      id: 'brand-20',
      name: 'VitalFuel Nutrition',
      podId: 'pod-4',
      defaultOperatingRule: '365_DAYS',
      // Multi-employee: 3 employees on CS (min 2 daily) so 1 leave can be covered by teammates
      processes: [makeProc('CS', 2, 2, 1), makeProc('ACC', 1, 1, 0, 'DAILY_EXCEPT_HOLIDAYS')],
    },
  ];

  // Assignments
  // Note: emp-4 & emp-24 are multi-brand employees (assigned to 2 brands) for MULTI_BRAND_RIPPLE testing.
  // Pod leads (emp-1, emp-10, emp-19, emp-27) + floaters (emp-9, emp-18, emp-26, emp-34) remain unencumbered float capacity.
  const assignments = [
    // Pod 1
    { id: 'asg-1', employeeId: 'emp-2', brandId: 'brand-1', processCodes: ['CS', 'Retention'], isPrimary: true },
    { id: 'asg-2', employeeId: 'emp-3', brandId: 'brand-2', processCodes: ['CS', 'ACC'], isPrimary: true },
    { id: 'asg-3', employeeId: 'emp-4', brandId: 'brand-3', processCodes: ['CS', 'NDR'], isPrimary: true },
    { id: 'asg-4', employeeId: 'emp-4', brandId: 'brand-4', processCodes: ['CS'], isPrimary: false }, // Multi-brand!
    // Multi-employee brand-5
    { id: 'asg-5', employeeId: 'emp-5', brandId: 'brand-5', processCodes: ['CS'], isPrimary: true },
    { id: 'asg-6', employeeId: 'emp-6', brandId: 'brand-5', processCodes: ['ACC'], isPrimary: true },
    { id: 'asg-7', employeeId: 'emp-7', brandId: 'brand-5', processCodes: ['NDR'], isPrimary: true },
    // emp-8 is spare/float in Pod 1

    // Pod 2
    { id: 'asg-8', employeeId: 'emp-11', brandId: 'brand-6', processCodes: ['CS', 'ACC'], isPrimary: true },
    { id: 'asg-9', employeeId: 'emp-12', brandId: 'brand-8', processCodes: ['CS', 'Retention'], isPrimary: true },
    { id: 'asg-10', employeeId: 'emp-13', brandId: 'brand-7', processCodes: ['CS', 'NDR'], isPrimary: true },
    { id: 'asg-11', employeeId: 'emp-14', brandId: 'brand-9', processCodes: ['CS'], isPrimary: true },
    // Multi-employee brand-10 (shared CS + Retention)
    { id: 'asg-12', employeeId: 'emp-15', brandId: 'brand-10', processCodes: ['CS', 'Retention'], isPrimary: true },
    { id: 'asg-13', employeeId: 'emp-16', brandId: 'brand-10', processCodes: ['CS'], isPrimary: true },
    // emp-17, emp-18 are floaters in Pod 2

    // Pod 3
    { id: 'asg-14', employeeId: 'emp-20', brandId: 'brand-11', processCodes: ['CS', 'NDR'], isPrimary: true },
    { id: 'asg-15', employeeId: 'emp-21', brandId: 'brand-12', processCodes: ['CS', 'ACC'], isPrimary: true },
    { id: 'asg-16', employeeId: 'emp-22', brandId: 'brand-13', processCodes: ['CS'], isPrimary: true },
    { id: 'asg-17', employeeId: 'emp-24', brandId: 'brand-14', processCodes: ['CS', 'Retention'], isPrimary: true },
    { id: 'asg-18', employeeId: 'emp-24', brandId: 'brand-13', processCodes: ['CS'], isPrimary: false }, // Multi-brand!
    // Multi-employee brand-15
    { id: 'asg-19', employeeId: 'emp-23', brandId: 'brand-15', processCodes: ['CS'], isPrimary: true },
    { id: 'asg-20', employeeId: 'emp-25', brandId: 'brand-15', processCodes: ['NDR'], isPrimary: true },
    { id: 'asg-21', employeeId: 'emp-26', brandId: 'brand-15', processCodes: ['ACC'], isPrimary: true },

    // Pod 4
    { id: 'asg-22', employeeId: 'emp-28', brandId: 'brand-16', processCodes: ['CS', 'Retention'], isPrimary: true },
    { id: 'asg-23', employeeId: 'emp-29', brandId: 'brand-17', processCodes: ['CS', 'ACC'], isPrimary: true },
    { id: 'asg-24', employeeId: 'emp-30', brandId: 'brand-18', processCodes: ['CS'], isPrimary: true },
    { id: 'asg-25', employeeId: 'emp-31', brandId: 'brand-19', processCodes: ['CS', 'NDR'], isPrimary: true },
    // Multi-employee brand-20 (3 employees sharing CS)
    { id: 'asg-26', employeeId: 'emp-32', brandId: 'brand-20', processCodes: ['CS', 'ACC'], isPrimary: true },
    { id: 'asg-27', employeeId: 'emp-33', brandId: 'brand-20', processCodes: ['CS'], isPrimary: true },
    { id: 'asg-28', employeeId: 'emp-34', brandId: 'brand-20', processCodes: ['CS', 'ACC'], isPrimary: true },
  ];

  // Realistic Indian Public Holidays covering current year & next year, including current month & next month
  const publicHolidays = [
    { id: 'hol-1', date: `${currYear}-01-26`, name: 'Republic Day' },
    { id: 'hol-2', date: `${currYear}-08-15`, name: 'Independence Day' },
    { id: 'hol-3', date: `${currYear}-10-02`, name: 'Gandhi Jayanti' },
    { id: 'hol-4', date: `${currYear}-12-25`, name: 'Christmas Day' },
    { id: 'hol-5', date: `${currYM}-15`, name: 'Year-End Operations Holiday' },
    { id: 'hol-6', date: `${nextYear}-01-01`, name: 'New Year Day' },
    { id: 'hol-7', date: `${nextYear}-01-26`, name: 'Republic Day' },
    { id: 'hol-8', date: `${nextYM}-14`, name: 'Makar Sankranti / Pongal' },
    { id: 'hol-9', date: `${nextYear}-08-15`, name: 'Independence Day' },
    { id: 'hol-10', date: `${nextYear}-10-02`, name: 'Gandhi Jayanti' },
  ];

  // Deduplicate holiday dates in case currYM-15 or nextYM-14 overlaps
  const seenDates = new Set();
  const uniqueHolidays = publicHolidays.filter((h) => {
    if (seenDates.has(h.date)) return false;
    seenDates.add(h.date);
    return true;
  });

  // 7 realistic PLANNED_LEAVE and COMP_OFF entries across current and next month
  const leaves = [
    {
      id: 'leave-1',
      employeeId: 'emp-2',
      date: `${currYM}-08`,
      type: 'PLANNED_LEAVE',
      reason: 'Family wedding',
    },
    {
      id: 'leave-2',
      employeeId: 'emp-4',
      date: `${currYM}-11`,
      type: 'PLANNED_LEAVE',
      reason: 'Medical appointment (Multi-brand impact)',
    },
    {
      id: 'leave-3',
      employeeId: 'emp-32',
      date: `${currYM}-10`,
      type: 'COMP_OFF',
      reason: 'Holiday comp-off (covered by teammates)',
    },
    {
      id: 'leave-4',
      employeeId: 'emp-11',
      date: `${currYM}-18`,
      type: 'PLANNED_LEAVE',
      reason: 'Personal leave',
    },
    {
      id: 'leave-5',
      employeeId: 'emp-15',
      date: `${currYM}-22`,
      type: 'COMP_OFF',
      reason: 'Sunday shift comp-off',
    },
    {
      id: 'leave-6',
      employeeId: 'emp-20',
      date: `${nextYM}-05`,
      type: 'PLANNED_LEAVE',
      reason: 'Out of station',
    },
    {
      id: 'leave-7',
      employeeId: 'emp-33',
      date: `${nextYM}-12`,
      type: 'COMP_OFF',
      reason: 'Holiday comp-off (covered by teammates)',
    },
  ];

  return {
    processes: PROCESSES,
    pods,
    employees,
    brands,
    assignments,
    publicHolidays: uniqueHolidays,
    leaves,
    rosters: {},
  };
}
