import { useState } from 'react'
import './App.css'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

const courseCategoryLabels = {
  MAJOR: '전공',
  MAJOR_REQUIRED: '전공필수',
  TEACHING_THEORY: '교직이론',
  TEACHING_LITERACY: '교직소양',
  PRACTICUM: '교육실습',
  TEACHING_OTHER: '기타교직',
  THESIS: '논문',
  NON_CREDIT: '비교과',
}

const icons = {
  cap: <path fill="currentColor" d="M1 8.5 12 4l11 4.5L12 13 4 9.7V17H2V9zm5 3.6 6 2.5 6-2.5v5.4c-3 3.2-9 3.2-12 0z" />,
  book: <path d="M12 5c-3-2-7-2-10 0v14c3-2 7-2 10 0 3-2 7-2 10 0V5c-3-2-7-2-10 0Zm0 0v14" />,
  card: <><rect x="1" y="4" width="22" height="16" rx="2" fill="currentColor" stroke="none" /><circle cx="8" cy="9" r="2" fill="white" stroke="none" /><path d="M4.5 16c0-4 7-4 7 0z" fill="white" stroke="none" /><path d="M15 8h5m-5 4h5m-5 4h5" stroke="white" strokeWidth="1.5" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
}

function Icon({ name }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke={name === 'cap' ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
}

const statusStyles = {
  충족: 'met',
  미충족: 'unmet',
  '해당 없음': 'not-applicable',
  면제: 'not-applicable',
}

function Status({ status, final = false }) {
  const style = statusStyles[status] ?? ''

  return (
    <span className={`status ${style} ${final ? 'status-final' : ''}`}>
      {status}
    </span>
  )
}

function DataTable({ titleId, headers, rows, renderNumber }) {
  return (
    <div
      className="table-scroll"
      tabIndex={0}
      role="region"
      aria-labelledby={titleId}
    >
      <table aria-labelledby={titleId}>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, cells }, index) => (
            <tr key={id}>
              <td>{renderNumber ? renderNumber(id, index + 1) : index + 1}</td>
              {cells.map((cell, column) => (
                <td key={headers[column + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Requirements({ type, icon, title, subtitle, result }) {
  const headingId = `${type}-title`

  return (
    <section className={`panel requirements ${type}`} aria-labelledby={headingId}>
      <h2 id={headingId} className="requirements-heading">
        <Icon name={icon} />
        <span>{title} {subtitle && <small>{subtitle}</small>}</span>

        <span className="requirements-heading-result">
          <span>최종 충족 여부</span>
          <Status status={result.status} />
        </span>
      </h2>

      <div className="panel-body">
        {result.items.length > 0 && (
          <DataTable
            titleId={headingId}
            headers={['No', '요건 항목', '기준', '이수 현황', '충족 여부']}
            rows={result.items.map((item) => ({
              id: item.id,
              cells: [
                item.name,
                item.criteria,
                <div>
                  <div>{item.actual ?? '—'}</div>
                  {item.status !== '미충족' && item.reason && <small>{item.reason}</small>}
                </div>,
                <Status status={item.status} />,
              ],
            }))}
          />
        )}
        {/* <div className="final-result">
          <strong>최종 충족 여부 :</strong>
          <Status status={result.status} final />
        </div> */}
      </div>
    </section>
  )
}

function YearSelect({ name }) {
  const currentYear = Number(new Intl.DateTimeFormat('en', {
    year: 'numeric',
    timeZone: 'Asia/Seoul',
  }).format(new Date()))
  const years = Array.from({ length: currentYear - 2024 + 1 }, (_, index) => currentYear - index)

  return (
    <select name={name} required defaultValue="">
      <option value="" disabled>선택</option>
      {years.map((year) => <option key={year} value={year}>{year}년</option>)}
    </select>
  )
}

function StudentRegistration({ open }) {
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  async function handleRegister(event) {
    event.preventDefault()
    if (saving) return
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    setSaving(true)
    setMessage('')

    try {
      const response = await fetch(`${apiBaseUrl}/api/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fields,
          admission_year: Number(fields.admission_year),
          assigned_supplement_credits: Number(fields.assigned_supplement_credits),
          master_teaching_waiver: fields.master_teaching_waiver === 'on',
        }),
      })
      const result = await response.json()
      if (!response.ok) {
        setMessage(result.message ?? '학생을 등록하지 못했습니다.')
        return
      }

      form.reset()
      setMessage(`${result.student_id} 학생을 등록했습니다.`)
    } catch {
      setMessage('학생을 등록하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel registration" id="student-registration" aria-labelledby="registration-title" hidden={!open}>
      <h2 id="registration-title">학생등록</h2>
      <form className="panel-body" onSubmit={handleRegister}>
        <fieldset disabled={saving}>
          <label>학번<input name="student_id" required maxLength={20} pattern="[A-Za-z0-9]+" autoCapitalize="characters" /></label>
          <label>이름<input name="student_name" required maxLength={50} /></label>
          <label>입학연도<YearSelect name="admission_year" /></label>
          <label>학위취득 방식
            <select name="degree_type" required defaultValue="">
              <option value="" disabled>선택</option>
              <option value="THESIS">논문제출</option>
              <option value="COURSE">논문제출 면제</option>
            </select>
          </label>
          <label>교원자격 취득 유형
            <select name="teacher_track" defaultValue="NONE">
              <option value="NONE">취득 대상 아님</option>
              <option value="NEW">신규 취득</option>
              <option value="CERTIFICATE_HOLDER">2급 이상 교원자격증 소지</option>
            </select>
          </label>
          <label>부과 보충학점
            <input name="assigned_supplement_credits" type="number" required min={0} max={9999.9} step={0.1} defaultValue={0} />
          </label>
          <label className="registration-checkbox">
            <input name="master_teaching_waiver" type="checkbox" />석사학위 교직 3학점 면제
          </label>
          <button type="submit">{saving ? '등록 중…' : '등록'}</button>
        </fieldset>
        <div role="status">{message}</div>
      </form>
    </section>
  )
}

function useRecordDeletion({ deleteUrl, idField, itemLabel, rows, saving, setMessage, refresh }) {
  const [selecting, setSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    if (!selecting) {
      setMessage('')
      setSelecting(true)
      return
    }
    if (deleting || saving || !selectedIds.length) return

    setDeleting(true)
    setMessage('')
    try {
      const response = await fetch(deleteUrl, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [idField]: selectedIds }),
      })
      if (!response.ok) throw new Error('삭제 실패')
      setSelectedIds([])
      setSelecting(false)
      try {
        await refresh()
      } catch {
        setMessage('목록을 갱신하지 못했습니다. 다시 조회해 주세요.')
      }
    } catch {
      setMessage(`${itemLabel}을 삭제하지 못했습니다. 다시 시도해 주세요.`)
    } finally {
      setDeleting(false)
    }
  }

  const buttons = (
    <>
      {selecting && <button type="button" disabled={deleting} onClick={() => {
        setSelectedIds([])
        setSelecting(false)
      }}>취소</button>}
      <button type="button" disabled={saving || deleting || (selecting ? !selectedIds.length : !rows.length)}
        onClick={handleDelete}>{selecting ? '삭제' : '선택삭제'}</button>
    </>
  )
  const renderNumber = selecting ? (id, number) => (
    <input type="checkbox" aria-label={`${number}번 ${itemLabel} 선택`} disabled={deleting}
      checked={selectedIds.includes(String(id))}
      onChange={(event) => {
        const checked = event.target.checked
        const recordId = String(id)
        setSelectedIds((ids) => checked ? [...ids, recordId] : ids.filter((value) => value !== recordId))
      }} />
  ) : undefined

  return { deleting, buttons, renderNumber }
}

function EnrollmentList({ studentId, rows, onRefresh }) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [courses, setCourses] = useState(null)
  const [courseLoading, setCourseLoading] = useState(false)
  const [courseError, setCourseError] = useState(false)
  const studentUrl = `${apiBaseUrl}/api/students/${encodeURIComponent(studentId)}`

  async function refresh() {
    const response = await fetch(`${studentUrl}/academic-check`)
    if (!response.ok) throw new Error('조회 실패')
    onRefresh(await response.json())
  }

  const { deleting, buttons: deleteButtons, renderNumber } = useRecordDeletion({
    deleteUrl: `${studentUrl}/enrollments`, idField: 'enrollment_ids', itemLabel: '수강이력',
    rows, saving, setMessage, refresh,
  })

  async function toggleForm() {
    setOpen(!open)
    if (open || courses?.length || courseLoading) return

    setCourseLoading(true)
    setCourseError(false)
    try {
      const response = await fetch(`${apiBaseUrl}/api/courses`)
      if (!response.ok) throw new Error('교과목 조회 실패')
      setCourses(await response.json())
    } catch {
      setCourseError(true)
    } finally {
      setCourseLoading(false)
    }
  }

  async function handleRegister(event) {
    event.preventDefault()
    if (saving || deleting) return
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    setSaving(true)
    setMessage('')

    try {
      const response = await fetch(`${studentUrl}/enrollments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fields,
          academic_year: Number(fields.academic_year),
          degree_credit_role: fields.degree_credit_role || null,
        }),
      })
      if (!response.ok) {
        const error = await response.json()
        setMessage(error.message ?? '수강이력을 저장하지 못했습니다.')
        setSaving(false)
        return
      }
    } catch {
      setMessage('등록 결과를 확인하지 못했습니다. 다시 조회해 주세요.')
      setSaving(false)
      return
    }

    form.reset()
    try {
      await refresh()
    } catch {
      setMessage('목록을 갱신하지 못했습니다. 다시 조회해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel courses" aria-labelledby="courses-title">
      <div className="courses-heading">
        <h2 id="courses-title"><Icon name="book" />수강이력 목록</h2>
        <div className="courses-actions">
          {deleteButtons}
          <button type="button" aria-expanded={open} aria-controls="enrollment-form"
            onClick={toggleForm}>{open ? '접기' : '추가'}</button>
        </div>
      </div>
      <form id="enrollment-form" className="panel-body enrollment-form" hidden={!open} onSubmit={handleRegister}>
        <fieldset disabled={saving || deleting}>
          <label>교과목명
            <select name="course_id" required defaultValue="" disabled={!courses?.length}>
              <option value="" disabled>
                {courseLoading ? '교과목 불러오는 중…' : courseError ? '교과목 조회 실패' : courses?.length === 0 ? '등록된 교과목 없음' : '선택'}
              </option>
              {courses?.map(({ course_id, course_name }) => (
                <option key={course_id} value={course_id}>{course_name}</option>
              ))}
            </select>
          </label>
          <label>학년도<YearSelect name="academic_year" /></label>
          <label>학기
            <select name="semester" required defaultValue="">
              <option value="" disabled>선택</option>
              <option value="1">1학기</option>
              <option value="2">2학기</option>
              <option value="SUMMER">여름학기</option>
              <option value="WINTER">겨울학기</option>
            </select>
          </label>
          <label>보충학점 여부
            <select name="degree_credit_role" defaultValue="">
              <option value="">해당없음</option>
              <option value="SUPPLEMENT">보충학점</option>
            </select>
          </label>
          <button type="submit" disabled={!courses?.length}>{saving ? '등록 중…' : '등록'}</button>
        </fieldset>
      </form>
      <div className="enrollment-message" role="status">{message}</div>
      <div className="panel-body">
        <DataTable titleId="courses-title" headers={['No', '학년도', '학기', '교과목코드', '교과목명', '이수구분', '학점', '보충학점']}
          rows={rows}
          renderNumber={renderNumber} />
      </div>
    </section>
  )
}

function RecognizedCourseList({ studentId, rows, onRefresh }) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [areas, setAreas] = useState(null)
  const [areaStatus, setAreaStatus] = useState('')

  const studentUrl = `${apiBaseUrl}/api/students/${encodeURIComponent(studentId)}`

  async function refresh() {
    const response = await fetch(`${studentUrl}/academic-check`)
    if (!response.ok) throw new Error('조회 실패')
    onRefresh(await response.json())
  }

  const { deleting, buttons: deleteButtons, renderNumber } = useRecordDeletion({
    deleteUrl: `${studentUrl}/recognized-courses`, idField: 'recognition_ids', itemLabel: '학부 인정과목',
    rows, saving, setMessage, refresh,
  })

  async function toggleForm() {
    setOpen(!open)
    if (open || areas || areaStatus === 'loading') return

    setAreaStatus('loading')
    try {
      const response = await fetch(`${apiBaseUrl}/api/basic-subject-areas`)
      if (!response.ok) throw new Error('기본이수분야 조회 실패')
      setAreas(await response.json())
      setAreaStatus('')
    } catch {
      setAreaStatus('error')
    }
  }

  async function handleRegister(event) {
    event.preventDefault()
    if (saving || deleting) return
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    setSaving(true)
    setMessage('')

    try {
      const response = await fetch(`${studentUrl}/recognized-courses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fields,
          course_category: fields.course_category,
          recognized_credits: Number(fields.recognized_credits),
          recognized_area: fields.recognized_area || null,
        }),
      })
      if (!response.ok) {
        const error = await response.json()
        setMessage(error.message ?? '학부 인정과목을 저장하지 못했습니다.')
        return
      }

      form.reset()
      try {
        await refresh()
      } catch {
        setMessage('목록을 갱신하지 못했습니다. 다시 조회해 주세요.')
      }
    } catch {
      setMessage('등록 결과를 확인하지 못했습니다. 다시 조회해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel courses recognized-courses" aria-labelledby="recognized-courses-title">
      <div className="courses-heading">
        <h2 id="recognized-courses-title"><Icon name="book" />학부 인정 학점 목록</h2>
        <div className="courses-actions">
          {deleteButtons}
          <button type="button" aria-expanded={open} aria-controls="recognized-course-form"
            onClick={toggleForm}>{open ? '접기' : '추가'}</button>
        </div>
      </div>
      <form id="recognized-course-form" className="panel-body enrollment-form" hidden={!open} onSubmit={handleRegister}>
        <fieldset disabled={saving || deleting}>
          <label>과목명<input name="original_course_name" required maxLength={150} /></label>
          <label>이수구분
            <select name="course_category" defaultValue="MAJOR" required>
              {['MAJOR', 'TEACHING_THEORY', 'TEACHING_LITERACY'].map((value) => (
                <option key={value} value={value}>{courseCategoryLabels[value]}</option>
              ))}
            </select>
          </label>
          <label>인정 학점<input name="recognized_credits" type="number" min={0.1} max={999.9} step={0.1} required /></label>
          <label>기본이수분야
            <select name="recognized_area" defaultValue="">
              <option value="">해당없음</option>
              {areas?.map(({ area_id, area_name }) => (
                <option key={area_id} value={area_id}>{Number(area_id.slice(1))}분야({area_name})</option>
              ))}
            </select>
            {areaStatus === 'loading' && <small role="status">기본이수분야 불러오는 중…</small>}
            {areaStatus === 'error' && <small role="status">기본이수분야를 불러오지 못했습니다. 폼을 다시 열어 주세요.</small>}
          </label>
          <button type="submit">{saving ? '등록 중…' : '등록'}</button>
        </fieldset>
      </form>
      <div className="enrollment-message" role="status">{message}</div>
      <div className="panel-body">
        {rows.length > 0 ? (
          <DataTable titleId="recognized-courses-title"
            headers={['No', '과목명', '이수구분', '인정 학점']} rows={rows} renderNumber={renderNumber} />
        ) : (
          <p>등록된 학부 인정 학점이 없습니다.</p>
        )}
      </div>
    </section>
  )
}

export default function App() {
  const [studentId, setStudentId] = useState('')
  const [lookup, setLookup] = useState(null)
  const [data, setData] = useState(null)
  const [registrationOpen, setRegistrationOpen] = useState(false)

  function refreshStudent(result) {
    setData((current) => current?.student.student_id === result.student.student_id ? result : current)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (lookup === 'loading') return

    const id = studentId.trim().toUpperCase()
    setData(null)

    if (!/^[A-Z0-9]+$/.test(id)) {
      setLookup('invalid')
      return
    }

    setLookup('loading')

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/students/${encodeURIComponent(id)}/academic-check`
      )

      if (response.status === 404) {
        setLookup('missing')
        return
      }

      if (!response.ok) throw new Error('조회 실패')

      setData(await response.json())
      setLookup('found')
    } catch {
      setLookup('error')
    }
  }

  const studentInfo = data ? [
    ['학번', data.student.student_id],
    ['이름', data.student.student_name],
    ['입학연도', data.student.admission_year ?? '—'],
    ['학위취득 방식', { THESIS: '논문제출', COURSE: '논문제출 면제' }[
      data.student.degree_type
    ] ?? '확인 필요'],
  ] : []

const courseRows = data?.enrollments.map((row) => ({
  id: row.enrollment_id,
  cells: [
    row.academic_year ?? '—',
    row.semester ?? '—',
    row.course_id,
    row.course_name,
    courseCategoryLabels[row.course_category] ?? '확인 필요',
    row.credits ?? '—',
    row.degree_credit_role === 'SUPPLEMENT' ? '보충' : '—',
  ],
})) ?? []

  const recognizedCourseRows = data?.recognizedCourses?.map((row) => ({
    id: row.recognition_id,
    cells: [
      row.original_course_name,
      courseCategoryLabels[row.course_category] ?? '—',
      row.recognized_credits,
    ],
  })) ?? []

  return (
    <>
      <header className="site-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true"><Icon name="cap" /></span>
          <div><strong>이화여자대학교 교육대학원</strong><span lang="en">Ewha Womans University<br />Graduate School of Education</span></div>
        </div>
        <h1>교육대학원 학사요건 충족 확인 시스템</h1>
      </header>

      <main>
        <form className="lookup" onSubmit={handleSubmit} noValidate>
          <label htmlFor="student-id">학번</label>
          <input id="student-id" type="text" autoCapitalize="characters" autoComplete="off"
            placeholder="학번 입력" value={studentId} aria-invalid={lookup === 'invalid'}
            onChange={(event) => setStudentId(event.target.value)} 
            disabled={lookup === 'loading'} />
          <button type="submit" disabled={lookup === 'loading'}><Icon name="search" />조회</button>
          <button type="button" aria-expanded={registrationOpen} aria-controls="student-registration"
            onClick={() => setRegistrationOpen((open) => !open)}>{registrationOpen ? '접기' : '학생등록'}</button>
        </form>
        <StudentRegistration open={registrationOpen} />
        <div className="lookup-message" role="status">
          {lookup === null && '예시) 학번 252SEE16, 252SEE05, 252SEE08'}
          {lookup === 'loading' && '조회 중입니다.'}
          {lookup === 'error' && '조회 중 오류가 발생했습니다. 다시 시도해 주세요.'}
          {lookup === 'invalid' && '학번을 영문과 숫자로 입력해 주세요.'}
          {lookup === 'missing' && '입력한 학번의 조회 결과가 없습니다.'}
          {lookup === 'found' && <span className="visually-hidden">조회 결과가 표시되었습니다.</span>}
        </div>

        {lookup === 'found' && data && (
          <div className="results">
            <section className="panel student" aria-labelledby="student-title">
              <h2 id="student-title"><Icon name="cap" />학생 기본정보</h2>
              <dl>{studentInfo.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            </section>
            <EnrollmentList key={data.student.student_id} studentId={data.student.student_id}
              rows={courseRows}
              onRefresh={refreshStudent} />
            <RecognizedCourseList key={`recognized-${data.student.student_id}`}
              studentId={data.student.student_id} rows={recognizedCourseRows} onRefresh={refreshStudent} />
            <div className="requirement-grid">
              <Requirements type="degree" icon="cap" title="석사학위 취득요건" result={data.degree} />
              <Requirements type="certificate" icon="card" title="교원자격증 취득요건" result={data.teacherCertificate} />
            </div>
          </div>
        )}
      </main>
    </>
  )
}
