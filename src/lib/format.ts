const lectureDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

/** "15 Dec 2026, 10:30 am" */
export const formatLectureDate = (iso: string) => lectureDate.format(new Date(iso))
