import type { CandidateProfile } from '../types';

export const DEFAULT_CANDIDATE_PROFILE: CandidateProfile = {
  schemaVersion: 3,
  fullName: 'Miko Angelo Bueza',
  location: 'Camarines Sur, Philippines (UTC+8)',
  education: [
    {
      id: 'edu-1',
      degree: 'Bachelor of Science in Agricultural Engineering',
      institution: 'Central Bicol State University of Agriculture',
      graduationYear: '2018',
      notes: '',
    },
  ],
  credentials: [
    {
      id: 'cred-1',
      title: 'Licensed Agricultural and Biosystems Engineer',
      details: 'Passed the Agricultural and Biosystems Engineer Licensure Examination',
      datePassed: 'August 2018',
    },
  ],
  employmentBackground: [
    {
      id: 'emp-1',
      organization:
        'Municipal Agriculturist Office, Local Government Unit of Pili',
      assignment: 'High Value Crop Commodity Section',
      location: 'Pili, Camarines Sur, Philippines',
      period: '',
      responsibilities: [
        'Agricultural machinery and irrigation-related activities',
        'Geotagged image mapping',
        'Geographic data export to Google Earth',
        'Site validation',
        'Identification of rice and high-value crop areas',
      ],
    },
  ],
  skills: [
    'Microsoft Excel and spreadsheet management',
    'Data organization and validation',
    'Geographic data management',
    'Google Earth',
    'Research and information gathering',
    'Technical documentation',
    'Administrative coordination',
    'Data collection and field validation',
    'Digital productivity tools',
    'Basic data analytics knowledge',
  ],
  technicalSkills: [
    { id: 'ts-1', name: 'Data organization and validation', level: 'Not Assessed' },
    { id: 'ts-2', name: 'Geographic data management', level: 'Not Assessed' },
    { id: 'ts-3', name: 'Research and information gathering', level: 'Not Assessed' },
    { id: 'ts-4', name: 'Technical documentation', level: 'Not Assessed' },
    { id: 'ts-5', name: 'Administrative coordination', level: 'Not Assessed' },
    { id: 'ts-6', name: 'Data collection and field validation', level: 'Not Assessed' },
    { id: 'ts-7', name: 'Basic data analytics knowledge', level: 'Basic' },
  ],
  softwareProficiency: [
    { id: 'sw-1', name: 'Microsoft Excel and spreadsheet management', level: 'Not Assessed' },
    { id: 'sw-2', name: 'Google Earth', level: 'Not Assessed' },
    { id: 'sw-3', name: 'Digital productivity tools', level: 'Not Assessed' },
  ],
  additionalTraining: [
    {
      id: 'train-1',
      title: 'Google Foundations: Data, Data, Everywhere',
      provider: 'Google / Coursera',
      details: 'Data analytics fundamentals, data lifecycle, and structured thinking',
    },
    {
      id: 'train-2',
      title: 'Excel Skills for Data Analytics',
      provider: 'Online Coursework',
      details: 'Spreadsheet modeling, formulas, cleaning, and analytical reporting',
    },
    {
      id: 'train-3',
      title: 'University of Michigan Online Courses',
      provider: 'University of Michigan',
      details: 'Structured online coursework',
    },
    {
      id: 'train-4',
      title: 'JLPT N4 Certification',
      provider: 'Japanese-Language Proficiency Test',
      details: 'Score: 97/180',
    },
  ],
  performanceMetrics: [
    {
      id: 'perf-1',
      label: 'Typing Speed',
      value: '51 WPM',
    },
    {
      id: 'perf-2',
      label: 'Typing Accuracy',
      value: '96%',
    },
  ],
  achievements: [],
  personalProjects: [],
  careerObjectives: [
    'Virtual Assistant',
    'General Administrative Assistant',
    'Data Entry Specialist',
    'Lead Generation Specialist',
    'Internet Researcher',
    'Data Management Assistant',
    'Operations Assistant',
    'Research Assistant',
    'Spreadsheet and Reporting Assistant',
  ],
  additionalNotes:
    'Career objectives represent target remote roles being explored, not prior employment titles. Unassessed skills require explicit user confirmation.',
  updatedAt: new Date().toISOString(),
};
