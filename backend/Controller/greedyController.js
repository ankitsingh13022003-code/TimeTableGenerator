

const ClassModel = require("../models/ClassModel");
const TeacherModel = require("../models/TeacherModel");
const RoomModel = require("../models/RoomModel");

// Helper to pick first available element
const pickFirst = (arr) => (arr && arr.length > 0 ? arr[0] : null);

// ==========================
// 1️⃣ GREEDY SCHEDULER (Constructive Algorithm)
// ==========================
// This greedy scheduler:
//
// - Picks teachers sequentially
// - Picks rooms with enough capacity
// - Picks first available timeslot
// - No optimization / no iterations
// - Works quickly but quality is low (as mentioned in report)

exports.generateGreedyTimetable = async (req, res) => {
  try {
    const { timeslots } = req.body;

    const classes = await ClassModel.find();
    const teachers = await TeacherModel.find();
    const rooms = await RoomModel.find();

    const timetable = [];

    const bookedTeachers = {}; // teacher_slot
    const bookedRooms = {};    // room_slot

    for (const cls of classes) {
      let assigned = false;

      // Step 1: Filter teachers that can teach this subject
      const validTeachers = teachers.filter((t) =>
        t.subjects.includes(cls.subject)
      );

      // Step 2: Filter rooms that have enough capacity
      const validRooms = rooms.filter((r) => r.capacity >= cls.size);

      // Step 3: Loop through timeslots and assign first valid combination
      for (const slot of timeslots) {
        const teacher = pickFirst(
          validTeachers.filter((t) => !bookedTeachers[`${t._id}_${slot}`])
        );
        const room = pickFirst(
          validRooms.filter((r) => !bookedRooms[`${r._id}_${slot}`])
        );

        if (teacher && room) {
          // Reserve teacher & room
          bookedTeachers[`${teacher._id}_${slot}`] = true;
          bookedRooms[`${room._id}_${slot}`] = true;

          timetable.push({
            classId: cls._id,
            subject: cls.subject,
            teacher,
            room,
            slot,
          });

          assigned = true;
          break;
        }
      }

      // If no slot available → leave unscheduled
      if (!assigned) {
        timetable.push({
          classId: cls._id,
          subject: cls.subject,
          teacher: null,
          room: null,
          slot: "NO_AVAILABLE_SLOT",
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Greedy timetable generated successfully!",
      timetable,
    });

  } catch (err) {
    console.error("Greedy Scheduler Error:", err);
    return res.status(500).json({
      success: false,
      message: "Error generating greedy timetable",
      error: err,
    });
  }
};
