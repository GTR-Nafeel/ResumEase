// Invented accounts, posts and records so every screen opens with something in it.
import { isoDay } from './schedule.js'
const at = (days) => `${isoDay(days)}T09:30:00`
export const DEMO_USERS = [
  { id: 'u-applicant', name: 'Sana Tariq', email: 'sana@example.com', kind: 'applicant', joined: at(-24), last: at(-1) },
  { id: 'u-company', name: 'Northline Group', email: 'hr@example.com', kind: 'company', plan: 'standard', joined: at(-96), last: at(0) },
  { id: 'u-publisher', name: 'Omar Farooq', email: 'omar@example.com', kind: 'publisher', joined: at(-70), last: at(-3), addedBy: 'u-company' },
  { id: 'u-admin', name: 'Site admin', email: 'admin@example.com', kind: 'admin', joined: at(-150), last: at(0) },
  { id: 'u-5', name: 'Papertrail Studio', email: 'jobs@example.com', kind: 'company', plan: 'basic', joined: at(-61), last: at(-9) },
  { id: 'u-6', name: 'Leena Haddad', email: 'leena@example.com', kind: 'applicant', joined: at(-58), last: at(-20) },
  { id: 'u-7', name: 'Marcus Bell', email: 'marcus@example.com', kind: 'applicant', joined: at(-33), last: at(-6) },
  { id: 'u-8', name: 'Rida Aslam', email: 'rida@example.com', kind: 'applicant', joined: at(-12), last: null },
]
export const SUBSCRIPTIONS = [
  { id: 's1', company: 'Northline Group', plan: 'standard', yearly: false, at: at(-95) },
  { id: 's2', company: 'Papertrail Studio', plan: 'basic', yearly: true, at: at(-60) },
]
export const DEPARTMENTS = [{ id: 'd-it', name: 'IT', owner: 'u-company' }, { id: 'd-hr', name: 'HR', owner: 'u-company' }, { id: 'd-fin', name: 'Finance', owner: 'u-company' }]
export const EMPLOYEES = [
  { id: 'e1', dept: 'd-it', name: 'Kamran Yousaf', email: 'kamran@example.com', position: 'Network Engineer', salary: 145000 },
  { id: 'e2', dept: 'd-it', name: 'Nida Saleem', email: 'nida@example.com', position: 'Support Officer', salary: 80000 },
  { id: 'e3', dept: 'd-hr', name: 'Fahad Iqbal', email: 'fahad@example.com', position: 'HR Officer', salary: 95000 },
  { id: 'e4', dept: 'd-fin', name: 'Sara Javed', email: 'sara@example.com', position: 'Accountant', salary: 110000 },
]
export const CATEGORIES = [{ id: 'c-int', name: 'Interview preparation' }, { id: 'c-cv', name: 'Resume writing' }, { id: 'c-job', name: 'Job search' }, { id: 'c-hr', name: 'For employers' }]
export const BLOGS = [
  { id: 'five-stories', category: 'c-int', title: 'Prepare five stories, not fifty answers', summary: 'Most interview questions are the same few questions in different clothes. Five good stories cover nearly all of them.', by: 'u-publisher', at: at(-6), image: '',
    body: `You cannot rehearse an answer for every question. You can prepare five stories from your own work and bend them to fit.\n\n## Pick these five\n- A problem you solved that nobody asked you to\n- A time you were wrong and what you changed\n- A disagreement with a colleague that ended well\n- Something you learned quickly under pressure\n- The piece of work you are proudest of\n\n## Tell each one in a minute\nSay what the situation was, what **you** did, and what happened because of it. Put a number in the ending if you honestly have one. If you do not, say how you knew it worked.\n\n## Practise out loud\nReading silently feels like practice but is not. Say each story to a friend or your phone, once, then stop. Word-perfect answers sound recited.` },
  { id: 'cv-shows-work', category: 'c-cv', title: 'Show the skill, do not just list it', summary: 'A skill in a list is a claim. The same skill inside a line about your work is evidence, and it scores higher.', by: 'u-publisher', at: at(-15), image: '',
    body: `Many CVs end with a long list of tools. A list tells the reader you have heard of something. It does not say you have used it.\n\n## Move skills into your work\nInstead of listing **Excel**, write what you did with it: "Built the monthly stock report in Excel, used by four branches."\n\n## What changes in ResumEase\nResumEase gives full credit when a skill appears in your experience, projects or certificates, and part credit when it is only listed. A person reading your CV tends to do the same.\n\n## Keep it true\nOnly write what you can talk about. The first interview question is often about the most impressive line on your CV.` },
  { id: 'read-job-post', category: 'c-job', title: 'How to read a job post before you apply', summary: 'Ten minutes with the post saves an evening on an application that was never going to fit.', by: 'u-publisher', at: at(-27), image: '',
    body: `## Split it in two\nMark what they **require** and what would be **nice to have**. If you meet most of the first list, apply. Few people meet both.\n\n## Look for the real job\nThe first three duties usually describe most of the week. Would you enjoy those?\n\n## Match the words, honestly\nIf the post says "customer support" and your CV says "client care", use their words where they are true for you. Do not paste the post into your CV. It is easy to spot.` },
  { id: 'fair-shortlist', category: 'c-hr', title: 'Agree what you need before you open a single CV', summary: 'The fairest shortlists are decided before anyone applies. Here is how to set criteria you can defend.', by: 'u-publisher', at: at(-40), image: '',
    body: `When criteria are vague, people fill the gap with instinct, and instinct favours whoever looks familiar.\n\n## Three questions to ask first\n- What must someone do in the first month?\n- Which skills could they learn here?\n- Would we turn away a strong person for lacking this?\n\n## Then hide the name\nReview the first round with names and schools hidden. Bring them back when you are choosing who to meet.\n\n## Look below the line\nRead a few CVs from just under your cut-off. If they look good, your criteria are wrong, not the people.` },
]
export const COMMENTS = [
  { id: 'k1', blogId: 'five-stories', parentId: null, name: 'Leena', email: 'leena@example.com', text: 'The "time you were wrong" one caught me out last month. Good list.', at: at(-5) },
  { id: 'k2', blogId: 'five-stories', parentId: 'k1', name: 'Omar Farooq', email: 'omar@example.com', text: 'It catches most people out. Pick a small, real mistake and spend most of the answer on what changed.', at: at(-4) },
]
export const SAMPLE_RESUME = { name: 'Sana Tariq', profession: 'Frontend Developer', email: 'sana@example.com', phone: '+92 300 0000011', address: 'Lahore', color: '#0D2735',
  summary: 'Frontend developer with three years of building dashboards and booking tools.',
  skills: 'React, TypeScript, JavaScript, CSS, Git, Figma',
  experience: [{ from: '2023-02', to: '', title: 'Frontend Developer', company: 'Harbour Foods', text: 'Built the ordering dashboard in React and TypeScript\nConnected it to REST APIs with the backend team\nReview code in Git for two juniors' }],
  education: [{ degree: 'BSc Computer Science', school: 'City University', end: '2022-06' }] }
