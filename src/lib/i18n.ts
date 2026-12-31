import 'server-only';
import { cookies } from 'next/headers';

// English text is the key. Anything missing here falls back to English.
const km: Record<string, string> = {
  Dashboard: 'ផ្ទាំងគ្រប់គ្រង', Projects: 'គម្រោង', Tasks: 'ភារកិច្ច', 'AI Staff': 'បុគ្គលិក AI', Documents: 'ឯកសារ', Approvals: 'ការអនុម័ត',
  'Sign out': 'ចាកចេញ', 'Sign in': 'ចូលប្រព័ន្ធ', Email: 'អ៊ីមែល', Password: 'ពាក្យសម្ងាត់', 'Private internal system': 'ប្រព័ន្ធប្រើប្រាស់ផ្ទៃក្នុង',
  'Needs deliverable': 'ត្រូវការលទ្ធផលការងារ', 'Comment (needed to reject or request changes)': 'មតិយោបល់ (ត្រូវការពេលបដិសេធ ឬស្នើកែប្រែ)',
  Search: 'ស្វែងរក', Filter: 'ត្រង', All: 'ទាំងអស់', Save: 'រក្សាទុក', Cancel: 'បោះបង់', Delete: 'លុប', Edit: 'កែប្រែ', Open: 'បើក', Download: 'ទាញយក',
  'New project': 'គម្រោងថ្មី', 'New task': 'ភារកិច្ចថ្មី', 'Upload document': 'ផ្ទុកឯកសារឡើង', 'Request approval': 'ស្នើសុំការអនុម័ត',
  'Edit project': 'កែគម្រោង', 'Edit task': 'កែភារកិច្ច', Notifications: 'ការជូនដំណឹង', 'Nothing needs your attention': 'មិនមានអ្វីត្រូវចាត់ការទេ',
  'No records yet': 'មិនទាន់មានទិន្នន័យ', Loading: 'កំពុងផ្ទុក', 'Something went wrong': 'មានបញ្ហាកើតឡើង', 'Try again': 'ព្យាយាមម្ដងទៀត',
  'Active projects': 'គម្រោងកំពុងដំណើរការ', 'Open tasks': 'ភារកិច្ចមិនទាន់ចប់', 'Overdue tasks': 'ភារកិច្ចហួសកំណត់', 'Pending approvals': 'រង់ចាំការអនុម័ត',
  'Upcoming deadlines': 'ថ្ងៃកំណត់ខាងមុខ', 'Recent decisions': 'ការសម្រេចចិត្តថ្មីៗ', 'Project name': 'ឈ្មោះគម្រោង', Client: 'អតិថិជន', Location: 'ទីតាំង',
  'Site dimensions': 'ទំហំដី', 'Site orientation': 'ទិសដី', 'Land area (m²)': 'ផ្ទៃដី (ម²)', 'Building type': 'ប្រភេទអគារ', 'Building requirements': 'តម្រូវការអគារ',
  Currency: 'រូបិយប័ណ្ណ', 'Estimated budget': 'ថវិកាប៉ាន់ស្មាន', 'Approved budget': 'ថវិកាអនុម័ត', 'Project manager': 'អ្នកគ្រប់គ្រងគម្រោង',
  'Start date': 'ថ្ងៃចាប់ផ្ដើម', 'Completion date': 'ថ្ងៃបញ្ចប់', Stage: 'ដំណាក់កាល', Status: 'ស្ថានភាព', Project: 'គម្រោង', Title: 'ចំណងជើង',
  Description: 'ការពិពណ៌នា', 'AI staff': 'បុគ្គលិក AI', Priority: 'អាទិភាព', Deadline: 'ថ្ងៃកំណត់', Progress: 'វឌ្ឍនភាព', Dependencies: 'ភារកិច្ចពាក់ព័ន្ធ',
  'Completion evidence': 'ភស្តុតាងបញ្ចប់ការងារ', History: 'ប្រវត្តិ', Name: 'ឈ្មោះ', Category: 'ប្រភេទ', Revision: 'ការកែសម្រួល', 'Prepared by': 'រៀបចំដោយ',
  'Reviewed by': 'ពិនិត្យដោយ', Uploaded: 'ថ្ងៃផ្ទុក', File: 'ឯកសារ', Type: 'ប្រភេទ', Amount: 'ចំនួនទឹកប្រាក់', Details: 'ព័ត៌មានលម្អិត', Comment: 'មតិយោបល់',
  Approve: 'អនុម័ត', Reject: 'បដិសេធ', 'Request changes': 'ស្នើកែប្រែ', 'Job description': 'ការពិពណ៌នាការងារ', 'System prompt': 'ការណែនាំប្រព័ន្ធ',
  Responsibilities: 'ទំនួលខុសត្រូវ', 'Required inputs': 'ព័ត៌មានដែលត្រូវការ', 'Expected outputs': 'លទ្ធផលរំពឹងទុក', 'Assigned tasks': 'ភារកិច្ចដែលបានចាត់',
  'Review history': 'ប្រវត្តិពិនិត្យ', 'Assign work': 'ចាត់ការងារ', 'Work status': 'ស្ថានភាពការងារ', Idle: 'ទំនេរ', Working: 'កំពុងធ្វើការ', 'Awaiting review': 'រង់ចាំពិនិត្យ',
  BRIEF: 'សង្ខេបគម្រោង', SITE_ANALYSIS: 'វិភាគទីតាំង', CONCEPT: 'គំនិតដំបូង', DESIGN_DEVELOPMENT: 'អភិវឌ្ឍការរចនា', FINAL_DRAWINGS: 'គំនូរចុងក្រោយ', TENDER: 'ការដេញថ្លៃ', CONSTRUCTION: 'សាងសង់', HANDOVER: 'ប្រគល់ការងារ',
  PLANNING: 'រៀបចំផែនការ', ACTIVE: 'កំពុងដំណើរការ', ON_HOLD: 'ផ្អាក', COMPLETED: 'បានបញ្ចប់', CANCELLED: 'បានលុបចោល',
  BACKLOG: 'រង់ចាំ', ASSIGNED: 'បានចាត់ចែង', IN_PROGRESS: 'កំពុងធ្វើ', IN_REVIEW: 'កំពុងពិនិត្យ', APPROVED: 'បានអនុម័ត',
  LOW: 'ទាប', MEDIUM: 'មធ្យម', HIGH: 'ខ្ពស់', URGENT: 'បន្ទាន់', DRAFT: 'ព្រាង', PENDING: 'រង់ចាំ', REJECTED: 'បានបដិសេធ', CHANGES_REQUESTED: 'ស្នើកែប្រែ', RETURNED: 'បានបញ្ជូនត្រឡប់',
  PROJECT_BRIEF: 'សង្ខេបគម្រោង', CONCEPT_DESIGN: 'ការរចនាគំនិត', ARCHITECTURAL_DRAWINGS: 'គំនូរស្ថាបត្យកម្ម', STRUCTURAL_DRAWINGS: 'គំនូររចនាសម្ព័ន្ធ', MEP_DRAWINGS: 'គំនូរ MEP', BOQ: 'BOQ', CONTRACTS: 'កិច្ចសន្យា', QUOTATIONS: 'សម្រង់តម្លៃ', SITE_REPORTS: 'របាយការណ៍ការដ្ឋាន', QAQC_REPORTS: 'របាយការណ៍ QA/QC', HANDOVER_DOCUMENTS: 'ឯកសារប្រគល់ការងារ',
  PROJECT_BUDGET: 'ថវិកាគម្រោង', SUPPLIER_SELECTION: 'ជ្រើសរើសអ្នកផ្គត់ផ្គង់', PURCHASE_ORDER: 'បញ្ជាទិញ', CONTRACT: 'កិច្ចសន្យា', MAJOR_VARIATION: 'ការផ្លាស់ប្ដូរធំ', FINAL_HANDOVER: 'ប្រគល់ការងារចុងក្រោយ',
};

export async function getT() {
  const lang = (await cookies()).get('lang')?.value === 'km' ? 'km' : 'en';
  const t = (key: string) => (lang === 'km' ? km[key] : undefined) ?? (/^[A-Z_]+$/.test(key) && key !== 'BOQ' ? key.replaceAll('_', ' ') : key);
  return { t, lang } as const;
}
