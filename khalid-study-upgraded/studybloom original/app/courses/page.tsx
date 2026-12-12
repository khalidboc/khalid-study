import { ModulePage } from '@/components/module-page';

export default function Courses() {
  return (
    <ModulePage
      title="My courses & subjects"
      description="Organise university courses, secondary-school subjects, and independent learning topics."
      table="courses"
      fields={[
        {
          name: 'title',
          label: 'Course or subject name',
          required: true,
          placeholder: 'e.g. Biology, Data Structures, Mathematics',
        },
        {
          name: 'code',
          label: 'Course code (optional)',
          placeholder: 'e.g. CSC 301, BIOLOGY, or leave blank',
        },
        {
          name: 'credit_units',
          label: 'Credit units (if applicable)',
          type: 'number',
        },
        { name: 'lecturer', label: 'Teacher / lecturer (optional)' },
        {
          name: 'difficulty',
          label: 'Difficulty (1–5)',
          type: 'number',
        },
      ]}
      columns={['code', 'credit_units', 'lecturer']}
      defaults={{ credit_units: 2, difficulty: 3 }}
      empty="Add your first course or subject to organise your learning."
    />
  );
}
