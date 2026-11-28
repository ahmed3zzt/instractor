
/* Compact course content — essential fundamentals only. */

const mkTask = (dayN, topicN, taskN, label) => ({
  id: `day-${String(dayN).padStart(2, "0")}-topic-${String(topicN).padStart(2, "0")}-task-${String(taskN).padStart(2, "0")}`,
  label,
});

const mkTopic = (dayN, topicN, title, labels) => ({
  id: `day-${String(dayN).padStart(2, "0")}-topic-${String(topicN).padStart(2, "0")}`,
  title,
  tasks: labels.map((label, i) => mkTask(dayN, topicN, i + 1, label)),
});

export const COURSE = {
  id: "codix-ds-intensive",
  title: "Instructor Dashboard",
  subtitle: "Data Structures — Intensive Essentials",
  totalHours: 9,
  days: [
    {
      id: "day-01",
      number: 1,
      title: "Pointers, Memory & Arrays",
      durationHours: 3,
      topics: [
        mkTopic(1, 1, "Pointers", [
          "Understand memory addresses and how variables are stored.",
          "Declare and initialize a pointer using & and *.",
          "Read and modify a value through a pointer.",
          "Pass a pointer to a function.",
          "Solve a simple pointer problem (swap two values).",
        ]),
        mkTopic(1, 2, "Memory Basics", [
          "Know the basic difference between Stack and Heap.",
          "Understand local variables and their lifetime.",
          "Allocate and release a single value using new and delete.",
          "Recognize a memory leak and avoid using a pointer after delete.",
        ]),
        mkTopic(1, 3, "Arrays", [
          "Understand arrays and contiguous memory.",
          "Access and traverse array elements using loops.",
          "Understand the basic relationship between arrays and pointers.",
          "Find an element and calculate the sum or maximum.",
          "Reverse an array using two pointers.",
        ]),
      ],
    },
    {
      id: "day-02",
      number: 2,
      title: "Stack & Queue",
      durationHours: 3,
      topics: [
        mkTopic(2, 1, "Stack", [
          "Understand the Stack and LIFO principle.",
          "Understand Push, Pop, Top, and IsEmpty.",
          "Implement a simple Stack using an array.",
          "Trace Stack operations step by step.",
          "Solve one basic Stack application problem.",
        ]),
        mkTopic(2, 2, "Queue", [
          "Understand the Queue and FIFO principle.",
          "Understand Enqueue, Dequeue, Front, and IsEmpty.",
          "Implement a simple Queue using an array.",
          "Understand the basic limitation of a linear Queue.",
          "Trace Queue operations and solve one basic application problem.",
        ]),
      ],
    },
    {
      id: "day-03",
      number: 3,
      title: "Linked List",
      durationHours: 3,
      topics: [
        mkTopic(3, 1, "Singly Linked List", [
          "Understand a Node and how nodes are connected by pointers.",
          "Create a Node and understand Head.",
          "Traverse a Linked List and search for a value.",
          "Insert a node at the beginning and at the end.",
          "Delete the first node and the last node.",
          "Handle an empty list and a list containing one node.",
          "Reverse a Singly Linked List.",
        ]),
      ],
    },
  ],
};

/* Convenience derived lookups */
export const DAY_BY_ID = Object.fromEntries(
  COURSE.days.map((day) => [day.id, day])
);

export const TOPIC_BY_ID = Object.fromEntries(
  COURSE.days.flatMap((day) =>
    day.topics.map((topic) => [topic.id, topic])
  )
);

export const ALL_TASKS = COURSE.days.flatMap((day) =>
  day.topics.flatMap((topic) => topic.tasks)
);

export const TOTAL_TASKS = ALL_TASKS.length;

export const TOTAL_TOPICS = COURSE.days.reduce(
  (count, day) => count + day.topics.length,
  0
);
