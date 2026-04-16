const mongoose = require("mongoose");
const ClassModel = require("../models/Faculty");
const TeacherModel = require("../models/Faculty");
const RoomModel = require("../models/Room");

// Utility: Random helper
const getRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ==========================
// 1️⃣ CONSTRAINT PROGRAMMING (Feasibility Filtering)
// ==========================
function applyConstraintProgramming(classes, teachers, rooms, timeslots) {
  const feasibleSchedules = [];

  for (const cls of classes) {
    const validRooms = rooms.filter((r) => r.capacity >= cls.size);
    const availableTeachers = teachers.filter(
      (t) =>
        t.subjects.includes(cls.subject) &&
        !t.unavailableSlots.includes(cls.slot)
    );

    if (validRooms.length && availableTeachers.length) {
      feasibleSchedules.push({
        classId: cls._id,
        subject: cls.subject,
        teacher: getRandom(availableTeachers),
        room: getRandom(validRooms),
        slot: getRandom(timeslots),
      });
    }
  }

  return feasibleSchedules;
}

// ==========================
// 2️⃣ GENETIC ALGORITHM (Global Optimization)
// ==========================
function runGeneticAlgorithm(initialSchedules, teachers, rooms, timeslots) {
  const populationSize = 30;
  const generations = 50;
  const mutationRate = 0.1;

  let population = Array.from({ length: populationSize }, () =>
    shuffleTimetable(initialSchedules)
  );

  for (let gen = 0; gen < generations; gen++) {
    const scored = population.map((schedule) => ({
      schedule,
      fitness: fitnessFunction(schedule),
    }));

    scored.sort((a, b) => a.fitness - b.fitness);

    const newPop = scored.slice(0, 5).map((x) => x.schedule);

    while (newPop.length < populationSize) {
      const parent1 = getRandom(scored.slice(0, 10)).schedule;
      const parent2 = getRandom(scored.slice(0, 10)).schedule;
      const child = crossover(parent1, parent2);

      if (Math.random() < mutationRate) mutate(child, teachers, rooms, timeslots);

      newPop.push(child);
    }

    population = newPop;
  }

  const best = population.sort((a, b) => fitnessFunction(a) - fitnessFunction(b))[0];
  return best;
}

function shuffleTimetable(schedule) {
  return schedule.map((s) => ({ ...s, slot: s.slot })).sort(() => Math.random() - 0.5);
}

function crossover(parent1, parent2) {
  const point = Math.floor(Math.random() * parent1.length);
  return [...parent1.slice(0, point), ...parent2.slice(point)];
}

function mutate(schedule, teachers, rooms, timeslots) {
  const idx = Math.floor(Math.random() * schedule.length);
  schedule[idx].teacher = getRandom(teachers);
  schedule[idx].room = getRandom(rooms);
  schedule[idx].slot = getRandom(timeslots);
}

function fitnessFunction(schedule) {
  let penalty = 0;

  const teacherMap = {};
  const roomMap = {};

  for (const s of schedule) {
    const keyTeacher = `${s.teacher._id}_${s.slot}`;
    const keyRoom = `${s.room._id}_${s.slot}`;

    if (teacherMap[keyTeacher]) penalty += 10;
    if (roomMap[keyRoom]) penalty += 10;

    teacherMap[keyTeacher] = true;
    roomMap[keyRoom] = true;

    penalty += Math.abs(s.room.capacity - s.classSize) / s.room.capacity;
  }

  return penalty;
}

// ==========================
// 3️⃣ TABU SEARCH (Local Optimization)
// ==========================
function tabuSearch(initialSolution, teachers, rooms, timeslots) {
  let best = [...initialSolution];
  let current = [...initialSolution];
  let tabuList = [];
  const maxIterations = 100;
  const tabuSize = 20;

  for (let i = 0; i < maxIterations; i++) {
    const neighbors = generateNeighbors(current, teachers, rooms, timeslots);
    const scored = neighbors.map((n) => ({
      schedule: n,
      fitness: fitnessFunction(n),
    }));

    scored.sort((a, b) => a.fitness - b.fitness);
    const bestNeighbor = scored[0];

    if (!tabuList.includes(bestNeighbor)) {
      current = bestNeighbor.schedule;
      if (fitnessFunction(current) < fitnessFunction(best)) best = current;

      tabuList.push(bestNeighbor);
      if (tabuList.length > tabuSize) tabuList.shift();
    }
  }

  return best;
}

function generateNeighbors(schedule, teachers, rooms, timeslots) {
  const neighbors = [];
  for (let i = 0; i < 3; i++) {
    const copy = JSON.parse(JSON.stringify(schedule));
    mutate(copy, teachers, rooms, timeslots);
    neighbors.push(copy);
  }
  return neighbors;
}

// ==========================
// 📘 MAIN CONTROLLER FUNCTION
// ==========================
exports.generateTimetable = async (req, res) => {
  try {
    const { timeslots } = req.body;

    const classes = await ClassModel.find();
    const teachers = await TeacherModel.find();
    const rooms = await RoomModel.find();

    const feasible = applyConstraintProgramming(classes, teachers, rooms, timeslots);
    const gaResult = runGeneticAlgorithm(feasible, teachers, rooms, timeslots);
    const finalSchedule = tabuSearch(gaResult, teachers, rooms, timeslots);

    res.status(200).json({
      success: true,
      message: "Optimized timetable generated successfully!",
      timetable: finalSchedule,
    });
  } catch (error) {
    console.error("Scheduler Error:", error);
    res.status(500).json({ success: false, message: "Error generating timetable", error });
  }
};
