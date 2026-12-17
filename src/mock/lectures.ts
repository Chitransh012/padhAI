// Fake data in the exact API.md format, used until the backend is ready.
import type { LectureDetail, LectureSummary } from '../types/lecture.ts'

const cpuScheduling: LectureDetail = {
  lectureId: 'lec_01JF8Q2CPUSCHED',
  title: 'Operating Systems: CPU Scheduling',
  createdAt: '2026-12-15T10:30:00+05:30',
  status: 'ready',
  fileType: 'video',
  mediaUrl: null, // a real signed S3 URL comes from the API
  error: null,
  notes: {
    summary:
      'CPU scheduling decides which process in the ready queue gets the CPU next. This lecture compares four classic algorithms (FCFS, SJF, Round Robin and Priority scheduling) using waiting time, turnaround time and response time, and works through one example to show how the choice of algorithm changes the average waiting time.',
    sections: [
      {
        heading: 'Why scheduling matters',
        points: [
          'A process alternates between CPU bursts and I/O bursts; the scheduler picks the next process whenever the CPU becomes free.',
          'Non-preemptive scheduling lets a process keep the CPU until it finishes or blocks; preemptive scheduling can take the CPU away (e.g. on a timer interrupt).',
          'The dispatcher performs the actual context switch; the time it takes is called dispatch latency.',
        ],
      },
      {
        heading: 'Scheduling criteria',
        points: [
          'Maximise CPU utilisation and throughput (processes completed per unit time).',
          'Minimise turnaround time = completion time − arrival time.',
          'Minimise waiting time = turnaround time − burst time (time spent in the ready queue).',
          'Minimise response time = time of first run − arrival time; important for interactive systems.',
        ],
      },
      {
        heading: 'First-Come, First-Served (FCFS)',
        points: [
          'Processes run in the order they arrive, using a simple FIFO queue. It is non-preemptive.',
          'Easy to implement, but the average waiting time can be long.',
          'Convoy effect: short processes wait behind one long CPU-bound process.',
          'Example: P1 = 24 ms, P2 = 3 ms, P3 = 3 ms arriving in that order → waiting times 0, 24, 27 → average 17 ms.',
        ],
      },
      {
        heading: 'Shortest Job First (SJF)',
        points: [
          'Runs the process with the shortest next CPU burst first.',
          'Provably optimal: gives the minimum average waiting time for a given set of processes.',
          'Same example in SJF order (P2, P3, P1) → waiting times 0, 3, 6 → average 3 ms.',
          'Problem: the length of the next burst is not known in advance, so it is predicted with exponential averaging: τₙ₊₁ = α·tₙ + (1 − α)·τₙ.',
          'The preemptive version is Shortest Remaining Time First (SRTF): a new, shorter job preempts the running one.',
        ],
      },
      {
        heading: 'Round Robin (RR)',
        points: [
          'Each process gets a fixed time quantum (typically 10–100 ms), then goes to the back of the ready queue. It is preemptive.',
          'Designed for time-sharing: good response time, and no process waits more than (n − 1) × q.',
          'Example with q = 4 ms: P1 runs 0–4, P2 4–7, P3 7–10, P1 10–30 → average waiting time ≈ 5.67 ms.',
          'Quantum too large → behaves like FCFS. Quantum too small → too many context switches, wasting CPU time.',
        ],
      },
      {
        heading: 'Priority scheduling',
        points: [
          'Each process has a priority number; the CPU goes to the highest-priority process (often the smallest number means highest priority).',
          'Can be preemptive or non-preemptive. SJF is a special case where priority = predicted burst length.',
          'Starvation: low-priority processes may never run if high-priority ones keep arriving.',
          'Aging fixes starvation by gradually raising the priority of processes that have waited a long time.',
        ],
      },
      {
        heading: 'Choosing an algorithm',
        points: [
          'FCFS: simple batch systems where fairness by arrival order is enough.',
          'SJF/SRTF: best average waiting time when burst lengths can be estimated well.',
          'Round Robin: interactive and time-sharing systems that need quick response.',
          'Priority: when some work is more important, always combined with aging.',
        ],
      },
    ],
    keyTerms: [
      { term: 'CPU burst', meaning: 'A period where a process runs on the CPU without doing I/O.' },
      { term: 'Ready queue', meaning: 'The list of processes in memory that are ready and waiting for the CPU.' },
      { term: 'Preemption', meaning: 'Taking the CPU away from a running process before its burst finishes.' },
      { term: 'Time quantum', meaning: 'The fixed time slice each process gets per turn in Round Robin.' },
      { term: 'Convoy effect', meaning: 'Short processes stuck waiting behind a long one in FCFS.' },
      { term: 'Starvation', meaning: 'A process waits indefinitely because others are always chosen first.' },
      { term: 'Aging', meaning: 'Increasing the priority of a process the longer it waits, to prevent starvation.' },
      { term: 'Context switch', meaning: 'Saving the state of one process and loading another’s so it can run.' },
    ],
  },
  flashcards: [
    { front: 'What is FCFS scheduling?', back: 'First-Come, First-Served: processes get the CPU in the order they arrive, using a FIFO queue. It is non-preemptive.' },
    { front: 'What is the convoy effect?', back: 'In FCFS, many short processes wait behind one long CPU-bound process, increasing the average waiting time.' },
    { front: 'Which algorithm gives the minimum average waiting time?', back: 'Shortest Job First (SJF). It is provably optimal for a given set of processes.' },
    { front: 'Why is SJF hard to implement exactly?', back: 'The length of the next CPU burst is unknown. It has to be predicted, usually with exponential averaging of past bursts.' },
    { front: 'What is SRTF?', back: 'Shortest Remaining Time First, the preemptive version of SJF. A newly arrived shorter job preempts the running process.' },
    { front: 'How does Round Robin work?', back: 'Each process runs for at most one time quantum, then moves to the back of the ready queue. It is preemptive.' },
    { front: 'What happens if the Round Robin time quantum is very large? Very small?', back: 'Very large: it behaves like FCFS. Very small: too many context switches, so overhead dominates.' },
    { front: 'What is starvation in priority scheduling?', back: 'A low-priority process waits indefinitely because higher-priority processes keep getting the CPU.' },
    { front: 'What is aging?', back: 'Gradually increasing the priority of processes that have waited a long time, so they eventually run. It prevents starvation.' },
    { front: 'Formulas for turnaround time and waiting time?', back: 'Turnaround = completion time − arrival time. Waiting = turnaround time − burst time.' },
  ],
  quiz: [
    {
      question: 'Which scheduling algorithm runs processes strictly in the order they arrive?',
      options: ['Round Robin', 'First-Come, First-Served', 'Shortest Job First', 'Priority scheduling'],
      answerIndex: 1,
      explanation: 'FCFS uses a FIFO queue: the first process to arrive is the first to get the CPU.',
    },
    {
      question: 'The convoy effect is mainly a problem in which algorithm?',
      options: ['FCFS', 'Round Robin', 'SRTF', 'Priority with aging'],
      answerIndex: 0,
      explanation: 'In FCFS, short processes queue up behind a long CPU-bound process, like cars behind a slow truck.',
    },
    {
      question: 'P1 (24 ms), P2 (3 ms) and P3 (3 ms) arrive at time 0 in that order. What is the average waiting time under FCFS?',
      options: ['3 ms', '5.67 ms', '17 ms', '27 ms'],
      answerIndex: 2,
      explanation: 'Waiting times are 0, 24 and 27 ms. (0 + 24 + 27) / 3 = 17 ms.',
    },
    {
      question: 'For the same three processes, what is the average waiting time under SJF?',
      options: ['3 ms', '6 ms', '10 ms', '17 ms'],
      answerIndex: 0,
      explanation: 'SJF runs P2, P3, then P1, so the waiting times are 0, 3 and 6 ms. (0 + 3 + 6) / 3 = 3 ms.',
    },
    {
      question: 'Using Round Robin with a 4 ms quantum on the same processes, what is the average waiting time?',
      options: ['3 ms', '4 ms', '5.67 ms', '17 ms'],
      answerIndex: 2,
      explanation: 'Schedule: P1 0–4, P2 4–7, P3 7–10, P1 10–30. Waiting: P1 = 6, P2 = 4, P3 = 7, so 17 / 3 ≈ 5.67 ms.',
    },
    {
      question: 'SJF is optimal with respect to which criterion?',
      options: ['Response time', 'Minimum average waiting time', 'CPU utilisation', 'Fairness'],
      answerIndex: 1,
      explanation: 'Running shorter jobs first always lowers the total waiting of the jobs behind them, giving the minimum average waiting time.',
    },
    {
      question: 'What is the preemptive version of SJF called?',
      options: ['Round Robin', 'Multilevel queue', 'Shortest Remaining Time First', 'Lottery scheduling'],
      answerIndex: 2,
      explanation: 'SRTF preempts the running process when a new process arrives with a shorter remaining burst.',
    },
    {
      question: 'If the Round Robin time quantum is made very large, the algorithm behaves like:',
      options: ['SJF', 'FCFS', 'Priority scheduling', 'SRTF'],
      answerIndex: 1,
      explanation: 'With a huge quantum every process finishes its burst in one turn, so they simply run in arrival order (FCFS).',
    },
    {
      question: 'What is the main drawback of a very small time quantum in Round Robin?',
      options: ['Starvation of long processes', 'Convoy effect', 'Too many context switches', 'Poor response time'],
      answerIndex: 2,
      explanation: 'Each quantum ends with a context switch. If the quantum is tiny, switching overhead takes a large share of CPU time.',
    },
    {
      question: 'Which technique prevents starvation in priority scheduling?',
      options: ['Aging', 'Paging', 'Increasing the time quantum', 'Using FCFS for ties'],
      answerIndex: 0,
      explanation: 'Aging raises the priority of waiting processes over time, so every process eventually runs.',
    },
  ],
}

const generating: LectureDetail = {
  lectureId: 'lec_01JF9A7DBMSNORM',
  title: 'DBMS: Normalization (1NF to BCNF)',
  createdAt: '2026-12-17T09:15:00+05:30',
  status: 'generating',
  fileType: 'audio',
  mediaUrl: null,
  notes: null,
  flashcards: null,
  quiz: null,
  error: null,
}

const transcribing: LectureDetail = {
  lectureId: 'lec_01JF9C3CNTCPIP',
  title: 'Computer Networks: TCP Congestion Control',
  createdAt: '2026-12-17T11:40:00+05:30',
  status: 'transcribing',
  fileType: 'video',
  mediaUrl: null,
  notes: null,
  flashcards: null,
  quiz: null,
  error: null,
}

const failed: LectureDetail = {
  lectureId: 'lec_01JF6K9MATHLAPL',
  title: 'Engineering Maths: Laplace Transforms',
  createdAt: '2026-12-12T16:05:00+05:30',
  status: 'failed',
  fileType: 'audio',
  mediaUrl: null,
  notes: null,
  flashcards: null,
  quiz: null,
  error: 'We couldn’t hear any speech in this recording. Check that the audio isn’t muted and upload it again.',
}

export const mockLectureDetails: LectureDetail[] = [cpuScheduling, generating, transcribing, failed]

/** What GET /lectures returns: only the summary fields. */
export const mockLectures: LectureSummary[] = mockLectureDetails.map(
  ({ lectureId, title, createdAt, status, fileType }) => ({ lectureId, title, createdAt, status, fileType }),
)
