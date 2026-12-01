import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { getAcademicCheck } from './academicCheck.js'
import { pool } from './db.js'

dotenv.config();

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_URL
}));

app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.post('/api/students', async (req, res) => {
  const { student_id, student_name, admission_year, degree_type,
    teacher_track, assigned_supplement_credits, master_teaching_waiver } = req.body ?? {}
  const id = typeof student_id === 'string' ? student_id.trim().toUpperCase() : ''
  const name = typeof student_name === 'string' ? student_name.trim() : ''

  if (!/^[A-Z0-9]{1,20}$/.test(id) || !name || [...name].length > 50 ||
      !Number.isInteger(admission_year) || admission_year < 2000 || admission_year > 2100 ||
      !['THESIS', 'COURSE'].includes(degree_type) ||
      !['NONE', 'NEW', 'CERTIFICATE_HOLDER'].includes(teacher_track) ||
      typeof assigned_supplement_credits !== 'number' ||
      !/^\d{1,4}(\.\d)?$/.test(String(assigned_supplement_credits)) ||
      typeof master_teaching_waiver !== 'boolean') {
    return res.status(400).json({ message: '학생 정보의 입력값을 확인해 주세요.' })
  }

  try {
    const { rows: [student] } = await pool.query(`
      INSERT INTO students (student_id, student_name, admission_year, degree_type,
                            teacher_track, assigned_supplement_credits, master_teaching_waiver)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (student_id) DO NOTHING
      RETURNING student_id
    `, [id, name, admission_year, degree_type, teacher_track,
      assigned_supplement_credits, master_teaching_waiver])

    if (!student) return res.status(409).json({ message: '이미 등록된 학번입니다.' })
    return res.status(201).json(student)
  } catch (error) {
    console.error('Student registration failed', error.code)
    return res.status(500).json({ message: '학생 정보를 저장하지 못했습니다.' })
  }
})

app.get('/api/basic-subject-areas', async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT area_id, area_name
      FROM basic_subject_areas
      WHERE area_id IN ('B01', 'B02', 'B03', 'B04', 'B05', 'B06')
      ORDER BY area_id
    `)
    return res.json(rows)
  } catch (error) {
    console.error('Basic subject area query failed', error.code)
    return res.status(500).json({ message: '기본이수분야를 불러오지 못했습니다.' })
  }
})

app.get('/api/courses', async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT course_id, course_name
      FROM courses
      ORDER BY course_name, course_id
    `)
    return res.json(rows)
  } catch (error) {
    console.error('Course list query failed', error.code)
    return res.status(500).json({ message: '교과목 목록을 불러오지 못했습니다.' })
  }
})

app.post('/api/students/:studentId/enrollments', async (req, res) => {
  const studentId = req.params.studentId.trim().toUpperCase()
  const { course_id, academic_year, semester, degree_credit_role } = req.body ?? {}
  const courseId = typeof course_id === 'string' ? course_id : ''

  if (!/^[A-Z0-9]{1,20}$/.test(studentId) || !courseId || courseId.length > 30 ||
      !Number.isInteger(academic_year) || academic_year < 0 || academic_year > 65535 ||
      !['1', '2', 'SUMMER', 'WINTER'].includes(semester) ||
      ![null, 'MAJOR_BASE', 'NONTHESIS_EXTRA', 'THESIS_SEMINAR', 'TEACHING', 'SUPPLEMENT', 'NOT_APPLICABLE'].includes(degree_credit_role)) {
    return res.status(400).json({ message: '수강이력 입력값을 확인해 주세요.' })
  }

  try {
    const { rows: [enrollment] } = await pool.query(`
      INSERT INTO enrollments (student_id, course_id, academic_year, semester, degree_credit_role)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING enrollment_id
    `, [studentId, courseId, academic_year, semester, degree_credit_role])
    return res.status(201).json(enrollment)
  } catch (error) {
    if (error.code === '23503') {
      return res.status(400).json({ message: '등록된 학생과 교과목 코드를 확인해 주세요.' })
    }
    console.error('Enrollment registration failed', error.code)
    return res.status(500).json({ message: '수강이력을 저장하지 못했습니다.' })
  }
})

app.delete('/api/students/:studentId/enrollments', async (req, res) => {
  const studentId = req.params.studentId.trim().toUpperCase()
  const { enrollment_ids } = req.body ?? {}

  if (!/^[A-Z0-9]{1,20}$/.test(studentId) ||
      !Array.isArray(enrollment_ids) || !enrollment_ids.length ||
      !enrollment_ids.every((id) => typeof id === 'string' && /^\d{1,19}$/.test(id) &&
        BigInt(id) <= 9223372036854775807n)) {
    return res.status(400).json({ message: '삭제할 수강이력을 확인해 주세요.' })
  }

  try {
    await pool.query(`
      DELETE FROM enrollments
      WHERE student_id = $1 AND enrollment_id = ANY($2::bigint[])
    `, [studentId, enrollment_ids])
    return res.status(204).end()
  } catch (error) {
    console.error('Enrollment deletion failed', error.code)
    return res.status(500).json({ message: '수강이력을 삭제하지 못했습니다.' })
  }
})

app.post('/api/students/:studentId/recognized-courses', async (req, res) => {
  const studentId = req.params.studentId.trim().toUpperCase()
  const { original_course_name, course_category, recognized_credits, recognized_area } = req.body ?? {}
  const name = typeof original_course_name === 'string' ? original_course_name.trim() : ''

  if (!/^[A-Z0-9]{1,20}$/.test(studentId) || !name || [...name].length > 150 ||
      !['MAJOR', 'TEACHING_THEORY', 'TEACHING_LITERACY'].includes(course_category) ||
      typeof recognized_credits !== 'number' || recognized_credits <= 0 ||
      !/^\d{1,3}(\.\d)?$/.test(String(recognized_credits)) ||
      (recognized_area !== null && (typeof recognized_area !== 'string' || !/^B0[1-6]$/.test(recognized_area)))) {
    return res.status(400).json({ message: '학부 인정과목 입력값을 확인해 주세요.' })
  }

  try {
    const { rows: [recognizedCourse] } = await pool.query(`
      INSERT INTO recognized_courses
        (student_id, original_course_name, course_category, recognized_credits, recognized_area)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING recognition_id
    `, [studentId, name, course_category, recognized_credits, recognized_area])
    return res.status(201).json(recognizedCourse)
  } catch (error) {
    if (error.code === '23503') {
      return res.status(400).json({ message: '등록된 학생과 기본이수분야를 확인해 주세요.' })
    }
    console.error('Recognized course registration failed', error.code)
    return res.status(500).json({ message: '학부 인정과목을 저장하지 못했습니다.' })
  }
})

app.delete('/api/students/:studentId/recognized-courses', async (req, res) => {
  const studentId = req.params.studentId.trim().toUpperCase()
  const { recognition_ids } = req.body ?? {}

  if (!/^[A-Z0-9]{1,20}$/.test(studentId) ||
      !Array.isArray(recognition_ids) || !recognition_ids.length ||
      !recognition_ids.every((id) => typeof id === 'string' && /^\d{1,19}$/.test(id) &&
        BigInt(id) <= 9223372036854775807n)) {
    return res.status(400).json({ message: '삭제할 학부 인정과목을 확인해 주세요.' })
  }

  try {
    await pool.query(`
      DELETE FROM recognized_courses
      WHERE student_id = $1 AND recognition_id = ANY($2::bigint[])
    `, [studentId, recognition_ids])
    return res.status(204).end()
  } catch (error) {
    console.error('Recognized course deletion failed', error.code)
    return res.status(500).json({ message: '학부 인정과목을 삭제하지 못했습니다.' })
  }
})

app.get('/api/students/:studentId/academic-check', async (req, res) => {
  res.set('Cache-Control', 'no-store')

  const studentId = req.params.studentId.trim().toUpperCase()

  if (!/^[A-Z0-9]+$/.test(studentId)) {
    return res.status(400).json({ message: '학번을 영문과 숫자로 입력해 주세요.' })
  }

  try {
    const result = await getAcademicCheck(studentId)

    if (!result) {
      return res.status(404).json({ message: '입력한 학번의 조회 결과가 없습니다.' })
    }

    return res.json(result)
  } catch (error) {
    console.error('Academic check query failed', error)
    return res.status(500).json({ message: '학사요건을 조회하지 못했습니다.' })
  }
})

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on ${PORT}`);
});
