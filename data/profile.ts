// Place your portrait at: public/images/portrait.webp (or portrait.jpg)
export const profile = {
  name: "Amir Shetaia",
  title: "Senior Software Engineer | Systems, HPC, and ML",
  location: "Ontario, Canada",
  headline: "Senior Software Engineer at AMD | MASc. in Electrical & Computer Engineering",
  portrait: "/images/portrait.webp", // Fallback to initials if not present
  portraitBadges: ["Systems", "HPC", "ML"],
  summary:
    "Senior Software Engineer at AMD working on GPU drivers for machine learning and data center workloads on the ROCm open-source platform. Background in deterministic optimization solvers, high-performance computing, and embedded systems with a strong focus on formal methods, verification, and machine learning systems.",
  bio: `Senior Software Engineer at AMD developing GPU drivers for the ROCm platform. Specializing in HPC systems, embedded systems architecture, and performance optimization. Experienced with OpenMP, performance profiling, and real-time systems. Research background in formal methods, verification & validation, and applications of LLMs in system design.`,
  social: {
    github: "https://github.com/NightBaRron1412",
    githubAmd: "https://github.com/ashetaia-amd",
    linkedin: "https://www.linkedin.com/in/ashetaia/",
    email: "mailto:ashetaia01@gmail.com"
  },
  resumeUrl: "/Amir-Shetaia-Resume.pdf",
  hero: {
    name: "Amir Shetaia",
    subtitle: "Senior Software Engineer | Systems, HPC, and ML",
    bio: "Developing GPU drivers for ML and data center workloads at AMD on the ROCm platform. Background in HPC optimization, formal methods, and verification systems.",
    commands: [
      "GPU drivers @ AMD ROCm",
      "HPC optimization with OpenMP",
      "Formal methods & verification research",
      "Real-time systems & embedded design"
    ],
    now: "Developing GPU drivers for machine learning and data center workloads on the ROCm open-source platform at AMD."
  },
  quickFacts: [
    { label: "Current Role", value: "Sr. Software Engineer @ AMD" },
    { label: "Location", value: "Ontario, Canada" },
    { label: "Education", value: "MASc ECE, Queen's University (GPA 4.3/4.3)" },
    { label: "Focus", value: "Deterministic Solvers, HPC, ML Systems" }
  ],
  nowCard: {
    title: "Now",
    body: "Currently developing GPU drivers for machine learning and data center workloads on the ROCm open-source platform at AMD."
  },
  skills: {
    "Languages": [
      { name: "C/C++" },
      { name: "Python" },
      { name: "C#" },
      { name: "Java" },
      { name: "Rust" },
      { name: "Go" },
      { name: "SQL" },
      { name: "JavaScript" },
      { name: "Assembly" },
      { name: "MATLAB" }
    ],
    "Firmware and Embedded": [
      { name: "Zephyr" },
      { name: "AUTOSAR OS" },
      { name: "Embedded Linux" },
      { name: "MCU Debugging" },
      { name: "Buildroot" }
    ],
    "Protocols and Standards": [
      { name: "MCTP" },
      { name: "PLDM" },
      { name: "SPDM" },
      { name: "FRU" },
      { name: "CAN" },
      { name: "LIN" },
      { name: "I2C" },
      { name: "SPI" },
      { name: "SMBus" },
      { name: "I3C" },
      { name: "Sensor Management" }
    ],
    "Cloud and DevOps": [
      { name: "AWS" },
      { name: "Docker" },
      { name: "Kubernetes" },
      { name: "Terraform" },
      { name: "CI/CD" }
    ],
    "System Design": [
      { name: "Distributed Systems" },
      { name: "Multithreading" },
      { name: "OpenMP" },
      { name: "HPC" },
      { name: "Computer Architecture" }
    ],
    "Debug and Tools": [
      { name: "GDB" },
      { name: "WinDbg" },
      { name: "Wireshark" },
      { name: "Oscilloscope/Logic Analyzer" }
    ],
    "AI and ML": [
      { name: "TensorFlow" },
      { name: "PyTorch" },
      { name: "Hugging Face" },
      { name: "Scikit-Learn" },
      { name: "YOLO" },
      { name: "NLP" },
      { name: "LLMs" }
    ]
  },
  experience: [
    {
      company: "AMD",
      companyUrl: "https://www.amd.com",
      logo: "/images/logos/amd.svg",
      role: "Senior Software Engineer",
      type: "Permanent Full-time",
      dates: "Jan 2026 – Present",
      location: "Toronto, Ontario, Canada · On-site",
      summary:
        "Developing GPU drivers for machine learning and data center workloads on the ROCm open-source platform.",
      bullets: [
        "Developing GPU drivers for machine learning and data center workloads on the ROCm open-source platform.",
        "Contributing to high-impact software projects supporting current and next-generation AMD GPUs.",
        "Debugging and resolving complex Linux kernel and driver issues reported by customers and QA.",
        "Designing and implementing new driver features, documenting technical decisions and trade-offs.",
        "Collaborating with compute, machine learning, and hardware teams across AMD.",
        "Engaging with the open-source community through upstream contributions and reviews."
      ],
      tech: ["Embedded Linux", "C++", "GPU Drivers", "ROCm", "Linux Kernel"]
    },
    {
      company: "HUAWEI",
      companyUrl: "https://www.huawei.com",
      logo: "/images/logos/Huawei_Standard_logo.svg.png",
      role: "R&D Software Engineer",
      dates: "Dec 2024 – Jan 2026",
      location: "Vancouver, BC (Remote)",
      summary:
        "Developed deterministic sparse linear solvers in C++ for large-scale optimization problems with a focus on HPC and reproducibility.",
      bullets: [
        "Developed a deterministic version of the OptVerse Cholesky solver in C++, ensuring reproducibility across runs.",
        "Optimized sparse linear solvers in C++ for large-scale optimization problems.",
        "Applied parallel programming (OpenMP) and HPC techniques to accelerate solver modules.",
        "Performed profiling and performance analysis to identify bottlenecks and guide optimizations.",
        "Investigated sources of non-determinism (parallel execution, floating-point operations) and contributed efficient solutions.",
        "Analyzed solver performance on Hans Mittelmann's benchmarks to provide insights that improved OptVerse competitiveness."
      ],
      tech: ["C++", "OpenMP", "HPC", "Python", "Linear Programming"]
    },
    {
      company: "Critlab at Queen's University",
      companyUrl: "https://critlab.smithengineering.queensu.ca/",
      logo: "/images/logos/critlab-logo.svg",
      role: "Laboratory Manager",
      dates: "Sep 2025 – Dec 2025",
      location: "Kingston, ON",
      summary:
        "Managed equipment and physical environment of the Safety Critical Software Engineering research lab.",
      bullets: [
        "Monitored and maintained equipment and physical environment of the research lab.",
        "Kept an up-to-date inventory of desks, workstation equipment, development hardware, test tools, and simulation devices.",
        "Tracked equipment location and assignments, coordinating access for lab members and ensuring proper usage.",
        "Identified high-use and low-use equipment to support purchasing decisions and resource planning.",
        "Maintained a safe and organized lab space, addressing safety and usability concerns as they arose."
      ],
      tech: ["Team Leadership", "Engineering"]
    },
    {
      company: "Critlab at Queen's University",
      companyUrl: "https://critlab.smithengineering.queensu.ca/",
      logo: "/images/logos/critlab-logo.svg",
      role: "Graduate Research Assistant",
      dates: "Sep 2024 – Dec 2025",
      location: "Kingston, ON",
      summary:
        "Research on integrating Large Language Models (LLMs) and NLP techniques into formal verification and anomaly detection systems.",
      bullets: [
        "Member of CritLab, conducting research on integrating LLMs and NLP techniques into formal verification and anomaly detection systems.",
        "Developed DeepParse, a hybrid LLM-enhanced log parsing framework that integrates large language models with rule-based parsers to improve accuracy and reduce manual configuration.",
        "Conducted research on applying LLMs and NLP methods to support formal verification, anomaly detection, and safety-critical system analysis.",
        "Investigated novel AI-assisted workflows for model checking, trace analysis, and automated reasoning in high-assurance software."
      ],
      tech: ["Embedded Devices", "Model Checking", "ISO 26262", "Formal Verification", "LLM", "Machine Learning"]
    },
    {
      company: "Queen's University",
      companyUrl: "https://www.queensu.ca",
      logo: "/images/logos/QueensLogo_colour.png",
      role: "Graduate Teaching Assistant",
      dates: "Jan 2025 – Dec 2025",
      location: "Kingston, ON",
      summary:
        "Teaching assistant for ELEC 471 (Safety Critical Software Engineering) and APSC 142 (Intro to Computer Programming).",
      bullets: [
        "ELEC 471: Delivered tutorials on safety-critical development, requirements engineering, hazard analysis, HARA, FMEA, STPA.",
        "Supported students in using model checking tools and formal verification techniques to analyze system behaviour.",
        "APSC 142: Supported weekly labs, grading, and mentoring for first-year engineering students learning C programming.",
        "Taught C programming, problem-solving patterns, and computational thinking."
      ],
      tech: ["C", "Model Checking", "Teaching", "Verification and Validation"]
    },
    {
      company: "Packt",
      companyUrl: "https://www.packtpub.com",
      logo: "/images/logos/Packt-Logo.png",
      role: "Technical Reviewer & Editor",
      dates: "Jan 2023 – Oct 2024",
      location: "London, UK (Remote)",
      summary:
        "Technical reviewer for published books, ensuring accuracy, clarity, and relevance of technical content.",
      bullets: [
        "Served as a technical reviewer for multiple published books, ensuring accuracy, clarity, and relevance of technical content.",
        "Created certification-style question banks and practice exams aligned with industry standards and learning objectives.",
        "Reviewed and validated hands-on exercises, code samples, and explanations for emerging technologies.",
        "Collaborated with authors and editors to improve structure, technical depth, and reader engagement across publications."
      ],
      tech: ["Technical Writing", "Information Technology"]
    },
    {
      company: "HUAWEI",
      companyUrl: "https://www.huawei.com",
      logo: "/images/logos/Huawei_Standard_logo.svg.png",
      role: "Cloud Engineer",
      dates: "Dec 2023 – Aug 2024",
      location: "Cairo, Egypt",
      summary:
        "Worked on cloud infrastructure and networking solutions within the Packet Switching team.",
      bullets: [
        "Worked on cloud infrastructure and networking solutions within the Packet Switching team.",
        "Contributed to the deployment and optimization of high-availability, scalable cloud systems.",
        "Assisted in configuring virtualized network functions (VNFs) and managing cloud-native workloads.",
        "Gained hands-on experience with telecom-grade systems, cloud orchestration, and Huawei's proprietary platforms."
      ],
      tech: ["Cloud Services", "Cloud Infrastructure", "Packet Switching"]
    },
    {
      company: "Valeo",
      companyUrl: "https://www.valeo.com",
      logo: "/images/logos/Valeo_Logo.svg.png",
      role: "Embedded Software Engineer",
      dates: "Jul 2023 – Nov 2023",
      location: "Cairo, Egypt",
      summary:
        "Developed embedded software for automotive systems with focus on protocol integration, testing, and CI automation.",
      bullets: [
        "Added support for Saleae and PicoScope analyzers in the global integration testing tool.",
        "Built a UI tool for Baby-LIN-II (LIN-bus simulation device) to view, record, and analyze LIN signals.",
        "Developed CI automation tools and scripts with WPF, C#, and Python.",
        "Improved performance and reliability of GUI tools for automotive testing.",
        "Worked with CAN/LIN protocols, conducted validation, and ensured MISRA C compliance."
      ],
      tech: ["Embedded Devices", "Python", "Embedded Software", "WPF"]
    },
    {
      company: "Tekomoro",
      companyUrl: "https://www.linkedin.com/company/tekomoro/",
      logo: "/images/logos/Tekomoro.png",
      role: "Software Engineer",
      dates: "Sep 2022 – Nov 2023",
      location: "Cairo, Egypt",
      summary:
        "Developed autonomous driving software for Low-Speed Autonomous Vehicles using LiDARs, cameras, and IMUs.",
      bullets: [
        "Developed autonomous driving software for Low-Speed Autonomous Vehicles (LSAVs) using LiDARs (mechanical and solid-state), cameras, and IMUs.",
        "Contributed to perception, localization, and path planning modules.",
        "Built and tested a LiDAR-based obstacle detection and tracking system.",
        "Improved navigation accuracy in GPS-denied environments through sensor fusion."
      ],
      tech: ["Embedded Devices", "Autonomous Vehicles", "Embedded Software", "Python", "Cloud Infrastructure"]
    },
    {
      company: "UCCD Mansoura Engineering",
      companyUrl: "https://www.linkedin.com/company/uccd-mansoura-engineering/",
      logo: "/images/logos/UCCD.png",
      role: "Embedded Systems Instructor",
      dates: "Feb 2022 – Feb 2023",
      location: "El Mansoura, Egypt",
      summary:
        "Delivered hands-on training in embedded systems, covering microcontrollers, sensors, and real-time applications.",
      bullets: [
        "Delivered hands-on training in embedded systems, covering microcontrollers, sensors, and real-time applications.",
        "Designed and taught project-based curricula using platforms like Arduino and STM32.",
        "Guided students through practical labs and final projects to build industry-relevant skills.",
        "Helped over 100+ students gain foundational and advanced knowledge in embedded systems."
      ],
      tech: ["Presentation Skills", "Arduino", "C", "Embedded Systems", "Embedded Software"]
    },
    {
      company: "Siemens EDA",
      companyUrl: "https://eda.sw.siemens.com",
      logo: "/images/logos/siemens-ag-logo.svg",
      role: "Embedded Software Engineer",
      dates: "Jul 2022 – Nov 2022",
      location: "Cairo, Egypt",
      summary:
        "Gained hands-on experience with MCU fundamentals, RTOS, AUTOSAR, functional safety, and embedded Linux development.",
      bullets: [
        "Gained hands-on experience with MCU fundamentals, including CPU architecture, memory management, startup processes, linker scripts, compilation flow, and interrupt handling.",
        "Worked with debugging tools to analyze and troubleshoot embedded software.",
        "Explored DevOps practices in embedded systems development, contributing to workflow automation and build processes.",
        "Conducted a deep dive into bootloaders, RTOS fundamentals, and AUTOSAR OS/layered architecture.",
        "Developed understanding of functional safety standards (ISO 26262) and their application in embedded software.",
        "Practiced Embedded Linux development using Buildroot and related tools, gaining exposure to kernel, drivers, and board bring-up workflows."
      ],
      tech: ["Embedded Software", "Embedded Linux", "RTOS", "C++", "AUTOSAR"]
    }
  ],
  projects: [
    {
      title: "AMDGPU: Fixes in the Linux GPU driver",
      slug: "amdgpu",
      role: "Senior Software Engineer · AMD",
      description:
        "Two patches to AMD's GPU driver, both merged in mainline Linux. One stops new GPU buffers from carrying old data, which was crashing multi-GPU communication. The other turns bad pointers away before the driver does any work.",
      tech: ["C", "Linux Kernel", "amdgpu", "amdkfd", "ROCm"],
      outcomes:
        "A one-flag root-cause fix for an RCCL crash, merged for Linux 7.1 and shipped in five stable kernel series, plus an early address check in the GEM_USERPTR ioctl.",
      repo: "",
      demo: "",
      featured: true,
      images: [],
      details: {
        problem:
          "Compute programs get GPU memory through the driver's KFD path. That path asked for buffers to be wiped when they were released, but not cleared when they were allocated, so a new buffer could still hold old data, including leftover page table entries. RCCL, the ROCm library that moves data between GPUs, keeps handshake fields named ptrExchange, head and tail in that memory. When they started out nonzero, the handshake was corrupted and the peer-to-peer transport crashed.",
        approach:
          "The driver's other allocation path, the GEM ioctl, already requested cleared memory for every userspace buffer. The KFD path was missing the same flag. The fix adds AMDGPU_GEM_CREATE_VRAM_CLEARED there, so the buffer is clean before any program sees it.",
        results:
          "Christian König reviewed the patch and it was merged for Linux 7.1 with a stable tag. The fix then shipped in stable releases 6.1.191, 6.6.140, 6.12.90, 6.18.32 and 7.0.9. The bug is also on public record as CVE-2026-46229."
      }
    },
    {
      title: "OptVerse: Deterministic Sparse Linear Solver",
      slug: "optverse",
      role: "R&D Software Engineer · Huawei",
      description:
        "Made Huawei's OptVerse Cholesky solver bit-for-bit reproducible across runs in C++/OpenMP without giving up HPC throughput.",
      tech: ["C++", "OpenMP", "HPC", "Sparse Linear Algebra", "Profiling"],
      outcomes:
        "Reproducible run-to-run output for a parallel sparse Cholesky solver, validated on Hans Mittelmann's optimization benchmarks to keep OptVerse competitive.",
      repo: "",
      demo: "",
      featured: true,
      images: [],
      details: {
        problem:
          "Parallel sparse Cholesky factorization produced run-to-run variation: non-associative floating-point reductions and non-deterministic OpenMP scheduling gave slightly different results each run, blocking reproducible benchmarking and root-cause debugging.",
        approach:
          "Traced the non-determinism to parallel reduction order and floating-point accumulation order; introduced deterministic reduction/scheduling strategies with controlled accumulation, then profiled the hot paths to recover the throughput the determinism constraints cost.",
        results:
          "Delivered a deterministic Cholesky solver with reproducible output across runs, validated on Hans Mittelmann's optimization benchmarks to keep OptVerse competitive on large-scale problems."
      }
    },
    {
      title: "DeepParse: LLM-Enhanced Log Parsing Framework",
      slug: "deepparse",
      role: "Project Lead",
      description: "Hybrid log parsing system combining DeepSeek-R1:8B and Drain algorithm achieving 97.6% accuracy across 16 datasets.",
      tech: ["LLMs", "DeepSeek-R1", "NLP", "Python", "Log Parsing"],
      outcomes: "97.6% accuracy across 16 datasets, improved anomaly detection and debugging pipelines through LLM-driven template generation.",
      repo: "https://github.com/NightBaRron1412/DeepParse",
      demo: "",
      featured: true,
      images: ["/images/projects/deepparse-1.svg", "/images/projects/deepparse-2.svg"],
      details: {
        problem: "Log parsing is critical for debugging but traditional deterministic methods struggle with variable formats and new log types.",
        approach: "Hybrid approach combining deterministic Drain parsing with LLM-driven template generation using DeepSeek-R1:8B for improved accuracy and adaptability.",
        results: "Achieved 97.6% parsing accuracy on 16 diverse datasets, enabling more effective anomaly detection and faster root cause analysis."
      }
    },
    {
      title: "VehiPlus: Embedded Telematics & Driver Assistance Platform",
      slug: "vehiplus",
      role: "Developer",
      description: "Raspberry Pi 4 based real-time diagnostics platform combining OBD-II telemetry, MQTT messaging, YOLO object detection, and ML for driver assistance.",
      tech: ["Raspberry Pi", "OBD-II", "MQTT", "YOLO", "TensorFlow", "MobileNet"],
      outcomes: "Real-time lane departure warnings, collision avoidance alerts, live telemetry monitoring, and OTA update framework for software-defined vehicle platform.",
      repo: "https://github.com/NightBaRron1412/VehiPlus",
      demo: "",
      featured: true,
      images: ["/images/projects/vehicleplus-1.svg", "/images/projects/vehicleplus-2.svg"],
      details: {
        problem: "Vehicle diagnostics and driver assistance systems require real-time processing with edge compute constraints and reliable connectivity.",
        approach: "Built edge ML platform on Raspberry Pi with OBD-II integration for vehicle state, MQTT for cloud connectivity, YOLO for visual perception, and TensorFlow MobileNet for efficient inference.",
        results: "Implemented lane departure detection and collision avoidance alerts with sub-100ms latency, designed OTA update mechanism as proof-of-concept for SDV platform evolution."
      }
    }
  ],
  otherProjects: [
    {
      title: "Money Dashboard",
      tag: "Product",
      category: "Product · Personal Finance",
      description:
        "A full-stack finance dashboard for accounts, cards, investments, budgets, savings goals, and multi-currency reporting, with Gemini-powered insights and voice transaction entry.",
      tech: ["Next.js", "TypeScript", "Supabase", "Gemini", "Recharts"],
      repo: "https://github.com/NightBaRron1412/money-dashboard",
      demo: "https://money.amirshetaia.com/demo"
    },
    {
      title: "Recipe Box",
      tag: "AI",
      category: "Product · AI Automation",
      description:
        "An Arabic-first recipe PWA and Telegram bot that turns social links, videos, photos, and text into structured recipes using Gemini and a serverless media resolver.",
      tech: ["Next.js", "Supabase", "Gemini", "Telegram", "Python"],
      repo: "https://github.com/NightBaRron1412/recipe-box",
      demo: "https://recipe-box-lemon.vercel.app"
    },
    {
      title: "Studio Manager",
      tag: "Product",
      category: "Desktop · Offline-first",
      description:
        "A fully Arabic, RTL desktop system for photography studios covering sales, customers, debts, bookings, expenses, reporting, and local-first data storage.",
      tech: ["Electron", "React", "TypeScript", "SQLite", "Tailwind CSS"],
      repo: "https://github.com/NightBaRron1412/studio_managment",
      demo: "https://github.com/NightBaRron1412/studio_managment/releases/latest"
    },
    {
      title: "StockPulse",
      tag: "Research",
      category: "Research Tool · Market Analysis",
      description:
        "A self-hosted stock research system that scans the S&P 500, combines multiple signals, advises on portfolio risk, and delivers Telegram and Discord alerts without auto-trading.",
      tech: ["Python", "FastAPI", "Next.js", "Pandas", "Market Data"],
      repo: "https://github.com/NightBaRron1412/stockpulse",
      demo: ""
    },
    {
      title: "Personal AI Companion",
      tag: "AI",
      category: "AI Product · Arabic-first",
      description:
        "A private AI companion with streaming chat, persistent editable memories, an evolving personality, Arabic dialect controls, and multi-model Google Gemma support.",
      tech: ["Next.js", "TypeScript", "Google Gemma", "AI SDK", "SQLite"],
      repo: "https://github.com/NightBaRron1412/personal-chatbot",
      demo: ""
    },
    {
      title: "Tetris AI Agent",
      tag: "AI",
      category: "Interactive AI · Game Agent",
      description:
        "A browser-based Tetris agent that evaluates placements in real time, improves its heuristic weights through hill climbing, and visualizes its decisions alongside a manual play mode.",
      tech: ["React", "TypeScript", "Vite", "Heuristic Search", "Vitest"],
      repo: "https://github.com/NightBaRron1412/tetris-ai-agent",
      demo: ""
    },
    {
      title: "ATmega32-CTOS",
      tag: "Systems",
      category: "Embedded · Driver Library",
      description:
        "A layered bare-metal driver suite for ATmega32 microcontrollers, with clean MCAL and HAL interfaces spanning core peripherals and reusable hardware modules.",
      tech: ["C", "AVR", "Bare Metal", "MCAL", "HAL"],
      repo: "https://github.com/NightBaRron1412/ATmega32-CTOS",
      demo: ""
    },
    {
      title: "Automated Planning",
      tag: "Research",
      category: "Graduate Work · Planning Systems",
      description:
        "Graduate-level planning systems across epidemic control, manufacturing, warehouse automation, epistemic reasoning, and space-colony domains.",
      tech: ["PDDL", "RDDL", "HDDL", "Epistemic Planning"],
      repo: "https://github.com/NightBaRron1412/CISC813-Automated-Planning-Assignments",
      demo: ""
    }
  ],
  education: {
    degrees: [
      {
        school: "Queen's University",
        schoolUrl: "https://www.queensu.ca",
        logo: "/images/logos/QueensLogo_colour.png",
        degree: "MASc. Electrical & Computer Engineering",
        year: "2024 – 2025",
        gpa: "4.3/4.3",
        details: "Research focus: Formal Methods, Verification & Validation, Large Language Models, System Modeling, Real-Time Systems"
      },
      {
        school: "Mansoura University",
        schoolUrl: "https://www.mans.edu.eg/en",
        logo: "/images/logos/Mansoura University.png",
        degree: "BEng. Mechatronics Engineering",
        year: "2019 – 2024",
        gpa: "3.80/4.0",
        details: "Excellence with Honours, Top 10 of class, Academic Excellence Scholarship"
      }
    ],
    certifications: [],
    awards: [
      {
        title: "HUAWEI ICT Competition (2024)",
        issuer: "HUAWEI",
        issuerUrl: "https://www.huawei.com",
        details: "First Prize Global (Shenzhen, China) and Grand Prize North Africa Regional (Tunisia) in Cloud Track",
        year: "2024"
      },
      {
        title: "Ideal Student Award",
        issuer: "Mansoura University",
        issuerUrl: "https://www.mans.edu.eg/en",
        details: "Recognition for academic performance and leadership",
        year: "2022"
      }
    ]
  },
  testimonials: [
    {
      quote:
        "During our volunteering activities at the Faculty of Engineering, I witnessed Amir's unwavering work ethic and dedication to excellence. He's an exceptional team player and proficient communicator who readily shares expertise and collaborates toward team objectives. A true tech enthusiast with contagious enthusiasm, and I wholeheartedly recommend him for any role.",
      name: "Hoda Saleh",
      trailer: "Acked-by",
      pull: "A true tech enthusiast with contagious enthusiasm.",
      title: "Volunteer Colleague, Faculty of Engineering MU",
      avatar: "/images/avatars/Huda Saleh.png"
    },
    {
      quote:
        "It's difficult to recommend Amir because he has so many outstanding aspects. To sum it up: he's one of the top engineers I've met. Excellent leader, technical skills continuously exceed expectations, eager to learn, and delivers tasks on time without effort. Each point deserves its own recommendation.",
      name: "Khaled Zoheir",
      trailer: "Reviewed-by",
      pull: "To sum it up: he's one of the top engineers I've met.",
      title: "Former Manager",
      avatar: "/images/avatars/Khaled Zohier.jpg"
    },
    {
      quote:
        "Amir is a highly motivated and hardworking individual, one of the brightest students I've worked with. He consistently delivered tasks on time, solved problems smartly, and performed exceptionally well in technical internships.",
      name: "Abdelrhman Mosad",
      trailer: "Reviewed-by",
      pull: "One of the brightest students I've worked with.",
      title: "Instructor & Embedded Software Engineer II",
      avatar: "/images/avatars/Abdulrahman Mosad.jpg"
    },
    {
      quote:
        "Amir is the perfect person for the perfect job. As a leader, his priority is always the team. As an instructor, he brings people from nothing to deep knowledge, laying solid foundations and creating well-educated individuals who can solve real-world problems.",
      name: "Mohamed Khalil",
      trailer: "Acked-by",
      pull: "He brings people from nothing to deep knowledge.",
      title: "M.Sc. Mechatronics, Team Colleague",
      avatar: "/images/avatars/Mohamed Khalil.jpg"
    },
    {
      quote:
        "Amir is an excellent team leader with outstanding knowledge. He genuinely supports his team and provides every possible way for them to succeed. A natural mentor and leader who elevates those around him.",
      name: "Mahmoud Ebrahim",
      trailer: "Tested-by",
      pull: "A natural mentor and leader who elevates those around him.",
      title: "Former Direct Report, Robotics & Embedded Systems Engineer",
      avatar: "/images/avatars/Mahmoud Ibrahim.jpg"
    },
    {
      quote:
        "Amir is a hardworking team leader with exceptional leadership skills and deep knowledge of embedded systems. He actively shares his expertise with others and creates an environment where team members grow and succeed.",
      name: "Mahmoud Labib",
      trailer: "Acked-by",
      pull: "Creates an environment where team members grow and succeed.",
      title: "Team Colleague, Process Development Engineer",
      avatar: "/images/avatars/Mahmoud Labib.jpg"
    }
  ],
  community: [
    {
      role: "Co-Founder",
      organization: "Mansoura Robotics Club",
      organizationUrl: "https://www.linkedin.com/company/mansoura-robotics-club/",
      details: "Organized 4 hackathons engaging 4,000+ participants in robotics and embedded systems.",
      year: "2022 – 2024"
    },
    {
      role: "HUAWEI ICT Academy Ambassador",
      organization: "HUAWEI",
      organizationUrl: "https://www.huawei.com",
      details: "Promoted ICT education and professional development in emerging markets.",
      year: "2024 – Present"
    }
  ],
  contact: {
    email: "ashetaia01@gmail.com",
    phone: ""
  }
};

export type Profile = typeof profile;
