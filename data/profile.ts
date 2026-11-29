/**
 * Single source of truth for every word on the site.
 * To add a role, project, award or side build, edit this file only:
 * the homepage, /work/[slug] pages, sitemap and structured data all read from it.
 */

export const profile = {
  name: "Amir Shetaia",
  title: "Senior Software Engineer, AMD",
  location: "Toronto area, Ontario, Canada",
  summary:
    "Senior Software Engineer at AMD writing Linux GPU drivers for machine-learning and data-center workloads on ROCm. Previously built a deterministic sparse solver at Huawei and researched reproducible LLM-assisted log parsing at Queen's University (EASE 2026).",

  /** Hero: the thesis of the whole site. */
  hero: {
    lead: "I make machines behave",
    emphasis: "the same way twice",
    intro:
      "I'm a senior software engineer on AMD's ROCm team, writing the Linux GPU drivers that machine-learning and data-center workloads run on. Before that I made a parallel sparse solver return bit-identical answers at Huawei, and at Queen's I built a log parser that uses a language model without inheriting its randomness. Different layers, one habit: making systems predictable."
  },

  /** The four-line answer to "who is this?" for anyone in a hurry. */
  glance: [
    { label: "Now", value: "Linux GPU drivers, ROCm", where: "AMD · 2026–" },
    { label: "Before", value: "Deterministic sparse solvers", where: "Huawei R&D · 2024–26" },
    { label: "Research", value: "Reproducible LLM log parsing", where: "Queen's · EASE 2026" },
    { label: "Origin", value: "Mechatronics & robotics", where: "Mansoura, Egypt" }
  ],

  social: {
    github: "https://github.com/NightBaRron1412",
    githubAmd: "https://github.com/ashetaia-amd",
    linkedin: "https://www.linkedin.com/in/ashetaia/",
    email: "mailto:ashetaia01@gmail.com"
  },
  resumeUrl: "/Amir-Shetaia-Resume.pdf",
  contact: { email: "ashetaia01@gmail.com" },

  /** Flagship work. Each entry gets its own page at /work/<slug>. */
  projects: [
    {
      slug: "optverse",
      title: "OptVerse: Deterministic Sparse Linear Solver",
      kicker: "Same input, same answer, at full speed",
      role: "R&D Software Engineer",
      org: "Huawei",
      years: "2024 – 2026",
      description:
        "Made the Cholesky solver inside Huawei's OptVerse optimizer return bit-for-bit identical results across runs, in C++ and OpenMP, without giving up parallel throughput.",
      tech: ["C++", "OpenMP", "HPC", "Sparse linear algebra", "Profiling"],
      repo: "",
      demo: "",
      links: [] as { label: string; href: string }[],
      details: {
        problem:
          "Parallel sparse Cholesky factorization produced slightly different results on every run. Floating-point addition isn't associative, so the order in which OpenMP threads finished their partial sums leaked into the answer.",
        why:
          "An optimizer that can't reproduce its own output is hard to benchmark and harder to debug: a regression and a scheduling accident look identical.",
        approach:
          "Traced the variation to parallel reduction order and floating-point accumulation order, then introduced deterministic reduction and scheduling strategies with controlled accumulation. Profiled the hot paths afterwards to win back the throughput the determinism constraints cost.",
        results:
          "A deterministic Cholesky solver with reproducible output across runs. Separately, optimizations to the sparse linear solvers delivered up to 40% performance improvement, and analysis on Hans Mittelmann's public optimization benchmarks fed back into OptVerse's competitiveness."
      }
    },
    {
      slug: "deepparse",
      title: "DeepParse: Hybrid Log Parsing with LLM-Synthesized Regex Masks",
      kicker: "An LLM's judgment, without its randomness",
      role: "Lead author · Master's thesis",
      org: "Queen's University · CritLab",
      years: "2024 – 2026",
      description:
        "A log parser that asks a fine-tuned LLM to write regex masks once, offline, then parses every line deterministically with Drain. 97.6% parsing accuracy on 16 LogHub systems, about 100× faster than per-line LLM inference.",
      tech: ["Python", "LLMs", "DeepSeek-R1", "LoRA", "Drain", "NLP"],
      repo: "https://github.com/NightBaRron1412/DeepParse",
      demo: "",
      links: [
        { label: "Code", href: "https://github.com/NightBaRron1412/DeepParse" },
        { label: "Thesis (QSpace)", href: "https://hdl.handle.net/1974/36138" },
        { label: "Model adapter", href: "https://huggingface.co/NightBaRron1412/deepparse-r1-8b" }
      ],
      details: {
        problem:
          "Logs are how engineers find out what a system did, but turning raw lines into templates is hard. Heuristic parsers like Drain are fast and deterministic but miss variables; parsing every line with an LLM is accurate but slow, expensive and different every time.",
        why:
          "Anomaly detection and root-cause analysis are only as good as the templates underneath them, and a parser that changes its mind between runs makes every downstream result suspect.",
        approach:
          "Separate the stochastic part from the deterministic part. At install time, an entropy-greedy sampler picks a small set of logs and a LoRA-tuned DeepSeek-R1-Distill-Llama-8B writes a validated bundle of regex masks. At run time, those masks replace variables with typed placeholders and Drain clusters the result, in linear time, forever.",
        results:
          "97.6% average parsing accuracy across 16 LogHub-2k systems, 0.30 s per 100 logs versus 29 s for per-line LLaMA-7B parsing, and identical templates for identical inputs by construction. Accepted at EASE 2026 in Glasgow, and the basis of my master's thesis."
      }
    },
    {
      slug: "vehiplus",
      title: "VehiPlus: Embedded Telematics & Driver Assistance Platform",
      kicker: "A car's senses on a Raspberry Pi",
      role: "Developer",
      org: "Independent project",
      years: "2023 – 2024",
      description:
        "A Raspberry Pi 4 platform combining OBD-II telemetry, MQTT messaging, YOLO object detection and MobileNet inference for real-time diagnostics and driver assistance.",
      tech: ["Raspberry Pi", "OBD-II", "MQTT", "YOLO", "TensorFlow", "MobileNet"],
      repo: "https://github.com/NightBaRron1412/VehiPlus",
      demo: "",
      links: [{ label: "Code", href: "https://github.com/NightBaRron1412/VehiPlus" }],
      details: {
        problem:
          "Diagnostics and driver assistance need real-time processing on hardware with tight compute budgets and unreliable connectivity.",
        why:
          "Software-defined vehicles push more of the car's behaviour into updatable software, which only works if the edge platform is fast, connected and safe to update.",
        approach:
          "OBD-II for vehicle state, MQTT for cloud connectivity, YOLO for visual perception and TensorFlow MobileNet for efficient on-device inference, all on a Raspberry Pi 4, with an over-the-air update path.",
        results:
          "Lane departure warnings and collision avoidance alerts with sub-100 ms latency, live telemetry, and an OTA update framework as a proof of concept for a software-defined vehicle platform."
      }
    }
  ],

  /** Academic identity. */
  research: {
    lab: { name: "CritLab, Safety-Critical Software Engineering", url: "https://critlab.smithengineering.queensu.ca/" },
    collaborator: "Dr. Sean Kauffman",
    interests: [
      "Formal methods and runtime verification",
      "Reproducibility in ML-assisted tooling",
      "Log analysis and anomaly detection",
      "Real-time and safety-critical systems"
    ],
    publications: [
      {
        title: "DeepParse: Hybrid Log Parsing with LLM-Synthesized Regex Masks",
        authors: "Amir Shetaia, Sean Kauffman",
        venue: "30th International Conference on Evaluation and Assessment in Software Engineering (EASE 2026), Glasgow",
        year: "2026",
        status: "Accepted, to appear (ACM)",
        href: "https://github.com/NightBaRron1412/DeepParse",
        bibtex: `@inproceedings{shetaia2026deepparse,
  author    = {Shetaia, Amir and Kauffman, Sean},
  title     = {{DeepParse}: Hybrid Log Parsing with {LLM}-Synthesized Regex Masks},
  booktitle = {Proceedings of the 30th International Conference on Evaluation
               and Assessment in Software Engineering ({EASE} 2026)},
  year      = {2026},
  address   = {Glasgow, Scotland, United Kingdom},
  publisher = {ACM},
  note      = {To appear}
}`
      },
      {
        title: "DeepParse: Hybrid LLM-Guided Pattern Mining for Accurate and Reproducible Log Parsing",
        authors: "Amir Shetaia",
        venue: "MASc thesis, Queen's University",
        year: "2026",
        status: "Published on QSpace",
        href: "https://hdl.handle.net/1974/36138",
        bibtex: ""
      }
    ],
    teaching: [
      { code: "ELEC 471", name: "Safety-Critical Software Engineering", note: "Tutorials on hazard analysis (HARA, FMEA, STPA), requirements, and model checking." },
      { code: "APSC 142", name: "Introduction to Computer Programming", note: "Labs and mentoring for first-year engineers learning C." }
    ]
  },

  /**
   * The career as chapters. `roles` reference experience entries by index-free key
   * (company + role) so reordering experience never breaks the story.
   */
  chapters: [
    {
      numeral: "I",
      years: "2019 – 2022",
      place: "Mansoura, Egypt",
      title: "The bench",
      body: [
        "It started with mechatronics at Mansoura University: motors, sensors and control loops, the places where code has to answer to something physical.",
        "I co-founded the Mansoura Robotics Club and helped grow it into four hackathons with more than 4,000 participants and partners like MathWorks and Dassault Systèmes. Teaching followed naturally: a year of embedded systems courses on Arduino and STM32 for over a hundred students."
      ],
      roles: ["Mansoura Robotics Club/Co-Founder", "UCCD Mansoura Engineering/Embedded Systems Instructor"]
    },
    {
      numeral: "II",
      years: "2022 – 2023",
      place: "Cairo",
      title: "Below the operating system",
      body: [
        "Then down a layer. Linker scripts, interrupt handlers, bootloaders and AUTOSAR internals at Siemens EDA. LiDAR perception and sensor fusion for low-speed autonomous vehicles at Tekomoro. CAN and LIN tooling at Valeo, where the CI automation I built cut regression time by 30%.",
        "Three companies in eighteen months, all working at the boundary where software meets a bus, a sensor or a chip."
      ],
      roles: ["Siemens EDA/Embedded Software Engineer", "Tekomoro/Software Engineer", "Valeo/Embedded Software Engineer"]
    },
    {
      numeral: "III",
      years: "2023 – 2024",
      place: "Cairo → Shenzhen",
      title: "Scale",
      body: [
        "At Huawei I traded single boards for telecom-grade cloud, configuring virtualized network functions in the Packet Switching core. The same year I took First Prize in the Cloud Track at the global final of the Huawei ICT Competition in Shenzhen, and graduated in the top ten of my class.",
        "On the side, I reviewed technical books for Packt and wrote certification-style question banks."
      ],
      roles: ["HUAWEI/Cloud Engineer", "Packt/Technical Reviewer & Editor"]
    },
    {
      numeral: "IV",
      years: "2024 – 2026",
      place: "Kingston, Ontario",
      title: "Proofs and logs",
      photo: { src: "/images/portrait.webp", alt: "Amir Shetaia standing beside the Queen's University welcome sign in Kingston, Ontario" },
      body: [
        "I moved to Canada for a research master's at Queen's University, in CritLab, the safety-critical software lab, finishing with a 4.3/4.3 GPA.",
        "My research asked a narrow question: can you use a language model's judgment without inheriting its randomness? DeepParse says yes. Let the model write the rules once, then parse deterministically forever. It became my thesis and a paper at EASE 2026. Along the way I taught safety-critical software engineering and first-year C, and managed the lab itself."
      ],
      roles: ["Critlab at Queen's University/Graduate Research Assistant", "Queen's University/Graduate Teaching Assistant", "Critlab at Queen's University/Laboratory Manager"]
    },
    {
      numeral: "V",
      years: "2024 – 2026",
      place: "Remote, Vancouver team",
      title: "The same answer, every run",
      body: [
        "In parallel, Huawei's R&D group in Vancouver brought me onto OptVerse, its mathematical optimization engine. The job was to make a parallel sparse Cholesky solver return bit-identical results on every run, then claw back the speed that cost.",
        "In practice that meant chasing a difference in the sixteenth digit back to which thread happened to finish first."
      ],
      roles: ["HUAWEI/R&D Software Engineer"]
    },
    {
      numeral: "VI",
      years: "2026 –",
      place: "Toronto",
      title: "Into the driver",
      body: [
        "Now I'm at AMD on the ROCm platform, writing Linux GPU drivers for machine-learning and data-center workloads, and debugging the kernel, driver and runtime issues that customers and QA bring back.",
        "It is the same thread that started on a robotics bench in Mansoura: getting software and hardware to agree on what actually happened."
      ],
      roles: ["AMD/Senior Software Engineer"]
    }
  ],

  experience: [
    {
      company: "AMD",
      role: "Senior Software Engineer",
      dates: "Jan 2026 – Present",
      location: "Toronto area, Ontario",
      summary: "Linux GPU drivers for machine-learning and data-center workloads on the open-source ROCm platform.",
      bullets: [
        "Developing Linux GPU drivers for ML and data-center workloads on ROCm, for current and next-generation AMD GPUs.",
        "Debugging and resolving complex kernel, driver and runtime issues reported by customers and QA.",
        "Designing and implementing new driver features, documenting technical decisions and trade-offs.",
        "Working with compute, machine-learning and hardware teams, and with the open-source community upstream."
      ],
      tech: ["C", "Linux kernel", "GPU drivers", "ROCm"]
    },
    {
      company: "HUAWEI",
      role: "R&D Software Engineer",
      dates: "Dec 2024 – Jan 2026",
      location: "Vancouver, BC (Remote)",
      summary: "Deterministic, high-performance sparse linear solvers in C++ for the OptVerse optimization engine.",
      bullets: [
        "Built a deterministic version of the OptVerse Cholesky solver in C++, reproducible across runs.",
        "Optimized sparse linear solvers for large-scale optimization problems, with up to 40% performance improvement.",
        "Accelerated solver modules with OpenMP; profiled to find and remove bottlenecks.",
        "Analyzed solver performance on Hans Mittelmann's benchmarks to improve OptVerse's competitiveness."
      ],
      tech: ["C++", "OpenMP", "HPC", "Python", "Linear programming"]
    },
    {
      company: "Critlab at Queen's University",
      role: "Laboratory Manager",
      dates: "Sep 2025 – Dec 2025",
      location: "Kingston, ON",
      summary: "Ran the equipment, inventory and physical space of the safety-critical software research lab.",
      bullets: [
        "Maintained the lab's equipment, development hardware, test tools and simulation devices.",
        "Tracked assignments and usage to inform purchasing and resource planning.",
        "Kept the space safe and organized for lab members."
      ],
      tech: ["Operations", "Lab management"]
    },
    {
      company: "Critlab at Queen's University",
      role: "Graduate Research Assistant",
      dates: "Sep 2024 – Dec 2025",
      location: "Kingston, ON",
      summary: "Research on bringing LLMs and NLP into formal verification and anomaly detection.",
      bullets: [
        "Built DeepParse, a hybrid LLM-plus-Drain log parser (EASE 2026, master's thesis).",
        "Explored LLM support for formal verification, anomaly detection and safety-critical system analysis.",
        "Investigated AI-assisted workflows for model checking, trace analysis and automated reasoning."
      ],
      tech: ["Formal verification", "Model checking", "LLMs", "ISO 26262", "Python"]
    },
    {
      company: "Queen's University",
      role: "Graduate Teaching Assistant",
      dates: "Sep 2024 – Dec 2025",
      location: "Kingston, ON",
      summary: "Teaching assistant for ELEC 471 (Safety-Critical Software Engineering) and APSC 142 (Intro to Programming).",
      bullets: [
        "ELEC 471: tutorials on requirements engineering and hazard analysis (HARA, FMEA, STPA); supported model-checking work.",
        "APSC 142: weekly labs, grading and mentoring for first-year engineers learning C."
      ],
      tech: ["C", "Model checking", "Teaching"]
    },
    {
      company: "Packt",
      role: "Technical Reviewer & Editor",
      dates: "Jan 2023 – Oct 2024",
      location: "London, UK (Remote)",
      summary: "Technical reviewer for published books; wrote certification-style question banks.",
      bullets: [
        "Reviewed published books for technical accuracy, clarity and relevance.",
        "Created and validated certification-style question banks and practice exams.",
        "Validated hands-on exercises and code samples with authors and editors."
      ],
      tech: ["Technical writing"]
    },
    {
      company: "HUAWEI",
      role: "Cloud Engineer",
      dates: "Dec 2023 – Aug 2024",
      location: "Cairo, Egypt",
      summary: "Cloud infrastructure and networking in the Packet Switching core team.",
      bullets: [
        "Deployed and optimized high-availability, scalable cloud systems.",
        "Configured virtualized network functions (VNFs) and cloud-native workloads on Huawei Cloud."
      ],
      tech: ["Cloud infrastructure", "VNFs", "Packet switching"]
    },
    {
      company: "Valeo",
      role: "Embedded Software Engineer",
      dates: "Jul 2023 – Nov 2023",
      location: "Cairo, Egypt",
      summary: "Automotive protocol tooling, test integration and CI automation.",
      bullets: [
        "Added Saleae and PicoScope analyzer support to the global integration testing tool.",
        "Built a UI tool for the Baby-LIN-II bus simulator to view, record and analyze LIN signals.",
        "Wrote CI automation in WPF, C# and Python that cut regression time by 30%.",
        "Worked with CAN/LIN, I2C/SPI, and validated MCTP, PLDM and SPDM communication standards."
      ],
      tech: ["C#", "Python", "CAN/LIN", "WPF"]
    },
    {
      company: "Tekomoro",
      role: "Software Engineer",
      dates: "Sep 2022 – Nov 2023",
      location: "Cairo, Egypt",
      summary: "Autonomous driving software for low-speed autonomous vehicles.",
      bullets: [
        "Worked on perception, localization and path planning with LiDARs, cameras and IMUs.",
        "Built and tested a LiDAR-based obstacle detection and tracking system.",
        "Improved navigation accuracy in GPS-denied environments through sensor fusion."
      ],
      tech: ["Python", "LiDAR", "Sensor fusion", "Autonomous vehicles"]
    },
    {
      company: "UCCD Mansoura Engineering",
      role: "Embedded Systems Instructor",
      dates: "Feb 2022 – Feb 2023",
      location: "Mansoura, Egypt",
      summary: "Project-based embedded systems courses on Arduino and STM32.",
      bullets: [
        "Designed and taught project-based curricula on microcontrollers, sensors and real-time applications.",
        "Guided more than 100 students through labs and final projects."
      ],
      tech: ["C", "Arduino", "STM32", "Teaching"]
    },
    {
      company: "Siemens EDA",
      role: "Embedded Software Engineer",
      dates: "Jul 2022 – Nov 2022",
      location: "Cairo, Egypt",
      summary: "MCU internals, RTOS, AUTOSAR, functional safety and embedded Linux (internship).",
      bullets: [
        "MCU fundamentals: startup, memory, linker scripts, compilation flow and interrupt handling.",
        "Bootloaders, RTOS internals (AUTOSAR OS, Zephyr) and ISO 26262 functional safety.",
        "Embedded Linux with Buildroot: kernel, drivers and board bring-up."
      ],
      tech: ["C", "RTOS", "AUTOSAR", "Embedded Linux"]
    },
    {
      company: "Mansoura Robotics Club",
      role: "Co-Founder",
      dates: "Feb 2021 – Oct 2022",
      location: "Mansoura, Egypt",
      summary: "Co-founded a student robotics club focused on hands-on learning and community.",
      bullets: [
        "Organized four hackathons with a combined attendance of more than 4,000.",
        "Built partnerships with MathWorks and Dassault Systèmes.",
        "Led workshops, training sessions and robotics competitions."
      ],
      tech: ["Leadership", "Event planning"]
    }
  ],

  /** The few things that deserve to be said out loud. */
  recognition: {
    feature: {
      title: "Huawei ICT Competition",
      result: "First Prize, Global Final",
      track: "Cloud Track (Cloud, AI & Big Data)",
      place: "Shenzhen, China",
      year: "2024",
      context:
        "An international student technology competition run by Huawei. I won the North Africa regional Grand Prize in Tunisia, then First Prize at the global final in Shenzhen."
    },
    ledger: [
      { year: "2026", title: "Paper accepted at EASE 2026", note: "DeepParse, with Dr. Sean Kauffman. Glasgow, Scotland." },
      { year: "2026", title: "MASc, Electrical & Computer Engineering", note: "Queen's University. GPA 4.3 / 4.3." },
      { year: "2024", title: "BEng, Mechatronics Engineering", note: "Mansoura University. Excellence with Honours, top ten of class, Academic Excellence Scholarship." },
      { year: "2022", title: "Ideal Student Award", note: "Mansoura University, for academic performance and leadership." },
      { year: "2021 – 22", title: "Four hackathons, 4,000+ participants", note: "As co-founder of the Mansoura Robotics Club." }
    ]
  },


  /** Three voices: someone I reported to, someone who reported to me, someone beside me. */
  testimonials: [
    {
      quote:
        "To sum it up: he's one of the top engineers I've met. Excellent leader, technical skills continuously exceed expectations, eager to learn, and delivers tasks on time.",
      name: "Khaled Zoheir",
      title: "Former manager",
      avatar: "/images/avatars/Khaled Zohier.jpg"
    },
    {
      quote:
        "He genuinely supports his team and provides every possible way for them to succeed. A natural mentor and leader who elevates those around him.",
      name: "Mahmoud Ebrahim",
      title: "Former direct report, Robotics & Embedded Systems Engineer",
      avatar: "/images/avatars/Mahmoud Ibrahim.jpg"
    },
    {
      quote:
        "As an instructor, he brings people from nothing to deep knowledge, laying solid foundations and creating well-educated individuals who can solve real-world problems.",
      name: "Mohamed Khalil",
      title: "Team colleague, M.Sc. Mechatronics",
      avatar: "/images/avatars/Mohamed Khalil.jpg"
    }
  ],

  /** Things built outside work: products, tools and experiments (archive). */
  otherProjects: [
    {
      title: "Money Dashboard",
      category: "Product · Personal Finance",
      description:
        "A full-stack finance dashboard for accounts, cards, investments, budgets, savings goals, and multi-currency reporting, with Gemini-powered insights and voice transaction entry.",
      tech: ["Next.js", "TypeScript", "Supabase", "Gemini", "Recharts"],
      repo: "https://github.com/NightBaRron1412/money-dashboard",
      demo: "https://money.amirshetaia.com/demo"
    },
    {
      title: "Recipe Box",
      category: "Product · AI Automation",
      description:
        "An Arabic-first recipe PWA and Telegram bot that turns social links, videos, photos, and text into structured recipes using Gemini and a serverless media resolver.",
      tech: ["Next.js", "Supabase", "Gemini", "Telegram", "Python"],
      repo: "https://github.com/NightBaRron1412/recipe-box",
      demo: "https://recipe-box-lemon.vercel.app"
    },
    {
      title: "Studio Manager",
      category: "Desktop · Offline-first",
      description:
        "A fully Arabic, RTL desktop system for photography studios covering sales, customers, debts, bookings, expenses, reporting, and local-first data storage.",
      tech: ["Electron", "React", "TypeScript", "SQLite", "Tailwind CSS"],
      repo: "https://github.com/NightBaRron1412/studio_managment",
      demo: "https://github.com/NightBaRron1412/studio_managment/releases/latest"
    },
    {
      title: "StockPulse",
      category: "Research Tool · Market Analysis",
      description:
        "A self-hosted stock research system that scans the S&P 500, combines multiple signals, advises on portfolio risk, and delivers Telegram and Discord alerts without auto-trading.",
      tech: ["Python", "FastAPI", "Next.js", "Pandas", "Market Data"],
      repo: "https://github.com/NightBaRron1412/stockpulse",
      demo: ""
    },
    {
      title: "Personal AI Companion",
      category: "AI Product · Arabic-first",
      description:
        "A private AI companion with streaming chat, persistent editable memories, an evolving personality, Arabic dialect controls, and multi-model Google Gemma support.",
      tech: ["Next.js", "TypeScript", "Google Gemma", "AI SDK", "SQLite"],
      repo: "https://github.com/NightBaRron1412/personal-chatbot",
      demo: ""
    },
    {
      title: "Tetris AI Agent",
      category: "Interactive AI · Game Agent",
      description:
        "A browser-based Tetris agent that evaluates placements in real time, improves its heuristic weights through hill climbing, and visualizes its decisions alongside a manual play mode.",
      tech: ["React", "TypeScript", "Vite", "Heuristic Search", "Vitest"],
      repo: "https://github.com/NightBaRron1412/tetris-ai-agent",
      demo: ""
    },
    {
      title: "ATmega32-CTOS",
      category: "Embedded · Driver Library",
      description:
        "A layered bare-metal driver suite for ATmega32 microcontrollers, with clean MCAL and HAL interfaces spanning core peripherals and reusable hardware modules.",
      tech: ["C", "AVR", "Bare Metal", "MCAL", "HAL"],
      repo: "https://github.com/NightBaRron1412/ATmega32-CTOS",
      demo: ""
    },
    {
      title: "Automated Planning",
      category: "Graduate Work · Planning Systems",
      description:
        "Graduate-level planning systems across epidemic control, manufacturing, warehouse automation, epistemic reasoning, and space-colony domains.",
      tech: ["PDDL", "RDDL", "HDDL", "Epistemic Planning"],
      repo: "https://github.com/NightBaRron1412/CISC813-Automated-Planning-Assignments",
      demo: ""
    }
  ],

  /** Searchable vocabulary for recruiters; rendered as plain text, not badges. */
  skills: {
    Systems: ["C", "C++", "Linux kernel", "GPU drivers", "ROCm", "OpenMP", "HPC", "Multithreading", "Computer architecture"],
    Embedded: ["Zephyr", "AUTOSAR OS", "Embedded Linux", "Buildroot", "CAN", "LIN", "I2C", "SPI", "I3C", "SMBus", "MCTP", "PLDM", "SPDM"],
    Verification: ["Model checking", "Formal verification", "ISO 26262", "HARA / FMEA / STPA"],
    "ML & data": ["PyTorch", "TensorFlow", "Hugging Face", "LoRA fine-tuning", "YOLO", "NLP", "LLMs"],
    Tooling: ["GDB", "WinDbg", "perf", "ftrace", "Wireshark", "Oscilloscope / logic analyzer", "Docker", "Kubernetes", "Terraform", "AWS", "CI/CD"],
    Languages: ["Python", "Rust", "Go", "C#", "Java", "SQL", "JavaScript", "Assembly", "MATLAB"]
  }
};

export type Profile = typeof profile;
export type Project = (typeof profile.projects)[number];
export type Experience = (typeof profile.experience)[number];

export const roleKey = (e: Pick<Experience, "company" | "role">) => `${e.company}/${e.role}`;
export const getProject = (slug: string) => profile.projects.find((p) => p.slug === slug);
