import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Building2, CalendarClock, CheckCircle2, Eye, EyeOff, FileText, FlaskConical, GraduationCap, Image as ImageIcon,
  Lock, MoveVertical, Paperclip, Route, School, Send, Shield, Sparkles, UploadCloud, X, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AcademicYear, ComplaintCategory, ComplaintVisibility, Division, User } from '../types';
import { complaintsApi, usersApi } from '../lib/api';
import { getCategoryLabel, getErrorMessage, getFileSize } from '../lib/utils';
import { Card, CardHeader } from '../components/ui/Card';
import { Input, Select, Textarea } from '../components/ui/Field';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/Page';

const CATEGORY_ICONS: Record<ComplaintCategory, LucideIcon> = {
  [ComplaintCategory.CLASSROOM]: School,
  [ComplaintCategory.CLEANING]: Sparkles,
  [ComplaintCategory.LAB]: FlaskConical,
  [ComplaintCategory.LIFT]: MoveVertical,
  [ComplaintCategory.FACILITIES]: Building2,
  [ComplaintCategory.TIMETABLE]: CalendarClock,
  [ComplaintCategory.TEACHER_RELATED]: GraduationCap,
  [ComplaintCategory.OTHER]: FileText,
};

const VISIBILITY: { value: ComplaintVisibility; label: string; text: string; icon: LucideIcon }[] = [
  { value: ComplaintVisibility.PUBLIC, label: 'Public', text: 'Staff handling it can see your name.', icon: Eye },
  { value: ComplaintVisibility.CONFIDENTIAL, label: 'Confidential', text: 'Shared only with the people resolving it.', icon: Lock },
  { value: ComplaintVisibility.ANONYMOUS, label: 'Anonymous', text: 'Your name is hidden from all staff.', icon: EyeOff },
];

const ALLOWED_TYPES = [
  'application/pdf', 'image/png', 'image/jpeg', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
const MAX_FILES = 5;
const MAX_SIZE = 10 * 1024 * 1024;

type Against = 'none' | 'teacher' | 'hod';

export const NewComplaintPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [against, setAgainst] = useState<Against>('none');
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '' as ComplaintCategory | '',
    visibility: ComplaintVisibility.PUBLIC,
    academic_year: (user?.academic_year || AcademicYear.YEAR_1) as string,
    division: (user?.division || Division.A) as string,
    accused_teacher_id: '',
  });

  useEffect(() => {
    usersApi.getTeachers().then(setTeachers).catch(() => setTeachers([]));
  }, []);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors(({ [key]: _, ...rest }) => rest);
  };

  const addFiles = (list: FileList | null) => {
    const incoming = Array.from(list || []).filter((file) => {
      if (!ALLOWED_TYPES.includes(file.type)) {
        toast.error(`${file.name}: only PDF, PNG, JPG, DOC and DOCX files are allowed`);
        return false;
      }
      if (file.size > MAX_SIZE) {
        toast.error(`${file.name} is larger than 10 MB`);
        return false;
      }
      return true;
    });
    setFiles((prev) => {
      const next = [...prev, ...incoming];
      if (next.length > MAX_FILES) toast.error(`You can attach up to ${MAX_FILES} files`);
      return next.slice(0, MAX_FILES);
    });
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (form.title.trim().length < 5) e.title = 'Give your complaint a title of at least 5 characters';
    if (form.description.trim().length < 20) e.description = 'Describe the issue in at least 20 characters';
    if (!form.category && against !== 'teacher') e.category = 'Choose the category that fits best';
    if (against === 'teacher' && !form.accused_teacher_id) e.accused_teacher_id = 'Choose the teacher';
    setErrors(e);
    if (Object.keys(e).length) {
      document.getElementById(Object.keys(e)[0])?.focus();
      return false;
    }
    return true;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const data = new FormData();
      data.append('title', form.title.trim());
      data.append('description', form.description.trim());
      data.append('category', against === 'teacher' ? ComplaintCategory.TEACHER_RELATED : (form.category as string));
      data.append('visibility', form.visibility);
      data.append('academic_year', form.academic_year);
      data.append('division', form.division);
      data.append('is_against_teacher', String(against === 'teacher'));
      data.append('is_against_hod', String(against === 'hod'));
      if (against === 'teacher') data.append('accused_teacher_id', form.accused_teacher_id);
      files.forEach((file) => data.append('files', file));

      const complaint = await complaintsApi.create(data);
      toast.success(`Complaint submitted · ${complaint.tracking_id}`);
      navigate(`/complaints/${complaint.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to submit complaint'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <button onClick={() => navigate(-1)} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <PageHeader title="Raise a complaint" description="Tell us what is wrong. We will route it to the person who can fix it." />
      </div>

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Details */}
          <Card>
            <CardHeader title="What happened?" description="Be specific: where, when and how it affects you." />
            <div className="space-y-5 p-5">
              <Input
                id="title"
                label="Title"
                required
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
                placeholder="e.g. Projector in Room 204 has not worked for a week"
                maxLength={200}
                error={errors.title}
              />
              <Textarea
                id="description"
                label="Description"
                required
                rows={6}
                value={form.description}
                onChange={(e) => update('description', e.target.value)}
                placeholder="Describe the problem, when it started, and anything you have already tried."
                error={errors.description}
                hint={`${form.description.trim().length} characters · minimum 20`}
              />
            </div>
          </Card>

          {/* Category */}
          <Card>
            <CardHeader title="Category" description="This decides who your complaint is sent to and how quickly it must be handled." />
            <div className="p-5">
              <div id="category" tabIndex={-1} role="radiogroup" aria-label="Category" className="grid grid-cols-2 gap-2.5 outline-none sm:grid-cols-4">
                {Object.values(ComplaintCategory).map((cat) => {
                  const Icon = CATEGORY_ICONS[cat];
                  const selected = form.category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        update('category', cat);
                        if (cat === ComplaintCategory.TEACHER_RELATED && against === 'none') setAgainst('teacher');
                      }}
                      className={`flex flex-col items-start gap-2.5 rounded-lg border p-3 text-left transition-all ${
                        selected
                          ? 'border-brand bg-brand-soft ring-1 ring-brand'
                          : 'border-line bg-surface hover:border-line-strong hover:bg-subtle'
                      }`}
                    >
                      <Icon className={`h-5 w-5 ${selected ? 'text-brand' : 'text-muted'}`} />
                      <span className={`text-[13px] font-medium leading-tight ${selected ? 'text-brand-ink' : 'text-ink'}`}>
                        {getCategoryLabel(cat)}
                      </span>
                    </button>
                  );
                })}
              </div>
              {errors.category && <p className="field-error">{errors.category}</p>}
            </div>
          </Card>

          {/* Against staff */}
          <Card>
            <CardHeader icon={<Shield />} title="Is this about a staff member?" description="Complaints about staff skip them and go straight to the person above them." />
            <div className="space-y-4 p-5">
              <div className="segmented" role="group" aria-label="Complaint against">
                {([['none', 'No'], ['teacher', 'A teacher'], ['hod', 'The HOD']] as [Against, string][]).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={against === value} onClick={() => setAgainst(value)}>
                    {label}
                  </button>
                ))}
              </div>
              {against === 'teacher' && (
                <Select
                  id="accused_teacher_id"
                  label="Which teacher?"
                  required
                  value={form.accused_teacher_id}
                  onChange={(e) => update('accused_teacher_id', e.target.value)}
                  placeholder="Select a teacher"
                  options={teachers.map((t) => ({ value: String(t.id), label: t.full_name }))}
                  error={errors.accused_teacher_id}
                  hint="This complaint will go directly to the HOD."
                  wrapperClassName="max-w-sm"
                />
              )}
              {against === 'hod' && (
                <p className="flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0" />
                  This complaint will go directly to the Principal. The HOD will not be able to see it.
                </p>
              )}
            </div>
          </Card>

          {/* Evidence */}
          <Card>
            <CardHeader icon={<Paperclip />} title="Evidence" description="Optional. Photos or documents help resolve things faster." />
            <div className="space-y-3 p-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  addFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInput.current?.click()}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), fileInput.current?.click())}
                role="button"
                tabIndex={0}
                className={`flex cursor-pointer flex-col items-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${
                  dragging ? 'border-brand bg-brand-soft' : 'border-line-strong hover:border-brand hover:bg-subtle'
                }`}
              >
                <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <UploadCloud className="h-5 w-5" />
                </span>
                <p className="text-sm text-ink">
                  <span className="font-medium text-brand">Click to upload</span> or drag and drop
                </p>
                <p className="mt-1 text-xs text-muted">PDF, PNG, JPG, DOC or DOCX · up to 10 MB each · {MAX_FILES} files max</p>
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  className="hidden"
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>
              {files.length > 0 && (
                <ul className="space-y-2">
                  {files.map((file, i) => (
                    <li key={`${file.name}-${i}`} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-hover text-muted">
                        {file.type.startsWith('image/') ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{file.name}</p>
                        <p className="text-xs text-muted">{getFileSize(file.size)}</p>
                      </div>
                      <Button variant="danger-ghost" size="sm" iconOnly onClick={() => setFiles((f) => f.filter((_, j) => j !== i))} aria-label={`Remove ${file.name}`}>
                        <X className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader title="Privacy" />
            <div className="space-y-2 p-4" role="radiogroup" aria-label="Visibility">
              {VISIBILITY.map(({ value, label, text, icon: Icon }) => {
                const selected = form.visibility === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => update('visibility', value)}
                    className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-all ${
                      selected ? 'border-brand bg-brand-soft ring-1 ring-brand' : 'border-line hover:bg-subtle'
                    }`}
                  >
                    <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${selected ? 'text-brand' : 'text-muted'}`} />
                    <span>
                      <span className={`block text-sm font-medium ${selected ? 'text-brand-ink' : 'text-ink'}`}>{label}</span>
                      <span className="block text-xs text-muted">{text}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader title="Your class" />
            <div className="grid grid-cols-2 gap-3 p-4">
              <Select
                label="Year"
                value={form.academic_year}
                onChange={(e) => update('academic_year', e.target.value)}
                options={Object.values(AcademicYear).map((y) => ({ value: y, label: `Year ${y}` }))}
              />
              <Select
                label="Division"
                value={form.division}
                onChange={(e) => update('division', e.target.value)}
                options={Object.values(Division).map((d) => ({ value: d, label: `Division ${d}` }))}
              />
            </div>
          </Card>

          <div className="rounded-xl border border-line bg-subtle p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-ink">
              <Route className="h-4 w-4 text-brand" /> What happens next
            </p>
            <ol className="mt-3 space-y-2.5 text-[13px] text-muted">
              {[
                'You get a tracking ID straight away.',
                'It is routed to your class teacher, the HOD or the Principal.',
                'You can follow every status update here.',
              ].map((step, i) => (
                <li key={step} className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface text-[11px] font-semibold text-ink ring-1 ring-line">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>

          <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting} leftIcon={<Send className="h-4 w-4" />}>
            Submit complaint
          </Button>
          <p className="-mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
            <CheckCircle2 className="h-3.5 w-3.5" /> You can follow it from My complaints
          </p>
        </div>
      </form>
    </div>
  );
};
