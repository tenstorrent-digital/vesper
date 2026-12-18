import type { TrackId } from "./schedule";

export interface Speaker {
  id: string;
  name: string;
  role: string;
  org: string;
  city: string;
  /** the track they're best known for; tints their monogram */
  track: TrackId;
  bio: string;
}

export const SPEAKERS: readonly Speaker[] = [
  {
    id: "priya-raman",
    name: "Priya Raman",
    role: "Compiler lead",
    org: "Lattice Compute",
    city: "Toronto",
    track: "compilers",
    bio: "Priya has led compiler teams for three accelerator startups and one that didn't make it. She maintains a widely used open MLIR dialect for dataflow hardware.",
  },
  {
    id: "tomas-havel",
    name: "Tomáš Havel",
    role: "Staff engineer",
    org: "Ferrite Labs",
    city: "Prague",
    track: "compilers",
    bio: "Tomáš works on loop transformations and tiling. Before that he wrote a polyhedral optimizer for his PhD and swore he'd never touch one again.",
  },
  {
    id: "amara-okafor",
    name: "Amara Okafor",
    role: "Developer advocate",
    org: "Opal Systems",
    city: "Lagos",
    track: "kernels",
    bio: "Amara teaches kernel programming to people who've never written one, and has run this workshop in eleven cities.",
  },
  {
    id: "lin-zhou",
    name: "Lin Zhou",
    role: "Kernel library maintainer",
    org: "Open Tensor Foundation",
    city: "Vancouver",
    track: "kernels",
    bio: "Lin maintains an open kernel library with 3,000 kernels and the CI that keeps them honest.",
  },
  {
    id: "diego-ferreira",
    name: "Diego Ferreira",
    role: "Performance engineer",
    org: "Tessel AI",
    city: "São Paulo",
    track: "kernels",
    bio: "Diego finds out why things are slow. He collects performance regressions the way other people collect stamps.",
  },
  {
    id: "hana-sato",
    name: "Hana Sato",
    role: "Research engineer",
    org: "Glasswing",
    city: "Tokyo",
    track: "kernels",
    bio: "Hana works on attention kernels and low-precision arithmetic, and co-authored two papers on block-sparse layouts.",
  },
  {
    id: "yusuf-demir",
    name: "Yusuf Demir",
    role: "PhD student",
    org: "Independent",
    city: "Istanbul",
    track: "compilers",
    bio: "Yusuf studies term rewriting for tensor programs and builds small DSLs in his spare time.",
  },
  {
    id: "ingrid-solberg",
    name: "Ingrid Solberg",
    role: "Verification engineer",
    org: "Northlake Silicon",
    city: "Oslo",
    track: "hardware",
    bio: "Ingrid tests compilers and chips by trying to break them, usually with generated programs.",
  },
  {
    id: "kwame-asante",
    name: "Kwame Asante",
    role: "Inference engineer",
    org: "Halyard",
    city: "Accra",
    track: "kernels",
    bio: "Kwame ports open models to new hardware and cares a lot about the last decimal place.",
  },
  {
    id: "mei-tanaka",
    name: "Mei Tanaka",
    role: "Framework engineer",
    org: "Quarry Research",
    city: "Osaka",
    track: "compilers",
    bio: "Mei works on graph capture and the boundary between eager frameworks and compilers.",
  },
  {
    id: "rafael-mendes",
    name: "Rafael Mendes",
    role: "Chip architect",
    org: "Northlake Silicon",
    city: "Austin",
    track: "hardware",
    bio: "Rafael designs on-chip interconnects and has opinions about mesh topologies that he will share at length.",
  },
  {
    id: "sofia-lindqvist",
    name: "Sofia Lindqvist",
    role: "Principal engineer",
    org: "Lattice Compute",
    city: "Stockholm",
    track: "compilers",
    bio: "Sofia has worked on ML compilers since before they were called that, across four frameworks and three companies.",
  },
  {
    id: "noor-haddad",
    name: "Noor Haddad",
    role: "Profiling tools lead",
    org: "Tessel AI",
    city: "Montréal",
    track: "systems",
    bio: "Noor builds the trace viewer her team lives in, and teaches people to read traces before they guess.",
  },
  {
    id: "elena-petrova",
    name: "Elena Petrova",
    role: "VP of architecture",
    org: "Opal Systems",
    city: "Toronto",
    track: "hardware",
    bio: "Elena has co-designed accelerators and their software stacks for twenty years, starting with DSPs.",
  },
  {
    id: "marcus-bell",
    name: "Marcus Bell",
    role: "Distributed systems engineer",
    org: "Glasswing",
    city: "Seattle",
    track: "systems",
    bio: "Marcus works on collectives, memory planning and getting large models to fit where they shouldn't.",
  },
  {
    id: "aditi-kulkarni",
    name: "Aditi Kulkarni",
    role: "Machine learning engineer",
    org: "Halyard",
    city: "Bengaluru",
    track: "kernels",
    bio: "Aditi builds autotuners and the infrastructure that runs them, and has strong opinions on search budgets.",
  },
  {
    id: "jonas-weber",
    name: "Jonas Weber",
    role: "Open-source maintainer",
    org: "Open Tensor Foundation",
    city: "Berlin",
    track: "systems",
    bio: "Jonas maintains an open compiler project and has reviewed more than 4,000 pull requests from first-time contributors.",
  },
  {
    id: "chen-wei",
    name: "Chen Wei",
    role: "Firmware engineer",
    org: "Ferrite Labs",
    city: "Taipei",
    track: "hardware",
    bio: "Chen writes the firmware that sits between the silicon and the runtime, including the power and thermal management.",
  },
];

export const speakerById = Object.fromEntries(
  SPEAKERS.map((speaker) => [speaker.id, speaker]),
) as Record<string, Speaker>;

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
