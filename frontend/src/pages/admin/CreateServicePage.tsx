import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2, Upload, ArrowLeft, ImageIcon } from 'lucide-react';
import PageHeader from '@/components/shared/PageHeader';
import { workshopService } from '@/services/workshopService';

const sessionSchema = z.object({
  start_at: z.string().min(1, 'Start date/time is required'),
  end_at: z.string().optional(),
  timezone: z.string().default('Asia/Kolkata'),
  capacity: z.coerce.number().int().positive().optional(),
  meeting_provider: z.string().optional(),
  meeting_link: z.string().url('Must be a valid URL').optional().or(z.literal('')),
});

const formSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  subtitle: z.string().max(300).optional(),
  slug: z.string().min(1, 'Slug is required').regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Must be lowercase letters, numbers, and hyphens'),
  service_type: z.string().min(1, 'Service type is required'),
  category: z.string().optional(),
  short_description: z.string().max(500).optional(),
  long_description: z.string().optional(),
  duration_minutes: z.coerce.number().int().positive().optional(),
  price_amount: z.coerce.number().min(0, 'Price must be 0 or more'),
  currency: z.string().default('INR'),
  max_seats: z.coerce.number().int().positive().optional(),
  prerequisites: z.string().optional(),
  who_should_attend: z.string().optional(),
  instructor_name: z.string().optional(),
  instructor_bio: z.string().optional(),
  recording_enabled: z.boolean().default(false),
  certificate_enabled: z.boolean().default(false),
  visibility_status: z.string().default('draft'),
  sessions: z.array(sessionSchema).optional(),
});

type FormValues = z.infer<typeof formSchema>;

const SERVICE_TYPES = ['workshop', 'bootcamp', 'masterclass', 'webinar', 'course', 'consultation'];
const VISIBILITY_OPTIONS = ['draft', 'private', 'unlisted', 'public'];
const MEETING_PROVIDERS = ['zoom', 'google_meet', 'microsoft_teams', 'custom'];

export default function CreateServicePage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const [posterFile, setPosterFile] = useState<File | null>(null);

  const { data: existingWorkshop, isLoading: loadingWorkshop } = useQuery({
    queryKey: ['workshop', id],
    queryFn: () => workshopService.get(id!),
    enabled: isEditing,
  });

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema) as any,
    defaultValues: {
      title: '',
      subtitle: '',
      slug: '',
      service_type: 'workshop',
      category: '',
      short_description: '',
      long_description: '',
      duration_minutes: undefined,
      price_amount: 0,
      currency: 'INR',
      max_seats: undefined,
      prerequisites: '',
      who_should_attend: '',
      instructor_name: '',
      instructor_bio: '',
      recording_enabled: false,
      certificate_enabled: false,
      visibility_status: 'draft',
      sessions: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'sessions',
  });

  // Populate form when editing
  useEffect(() => {
    if (existingWorkshop) {
      reset({
        title: existingWorkshop.title,
        subtitle: existingWorkshop.subtitle ?? '',
        slug: existingWorkshop.slug,
        service_type: existingWorkshop.service_type,
        category: existingWorkshop.category ?? '',
        short_description: existingWorkshop.short_description ?? '',
        long_description: existingWorkshop.long_description ?? '',
        duration_minutes: existingWorkshop.duration_minutes ?? undefined,
        price_amount: existingWorkshop.price_amount / 100,
        currency: existingWorkshop.currency,
        max_seats: existingWorkshop.max_seats ?? undefined,
        prerequisites: existingWorkshop.prerequisites ?? '',
        who_should_attend: existingWorkshop.who_should_attend ?? '',
        instructor_name: existingWorkshop.instructor_name ?? '',
        instructor_bio: existingWorkshop.instructor_bio ?? '',
        recording_enabled: existingWorkshop.recording_enabled,
        certificate_enabled: existingWorkshop.certificate_enabled,
        visibility_status: existingWorkshop.visibility_status,
        sessions: existingWorkshop.sessions?.map((s) => ({
          start_at: s.start_at.slice(0, 16),
          end_at: s.end_at ? s.end_at.slice(0, 16) : '',
          timezone: s.timezone,
          capacity: s.capacity ?? undefined,
          meeting_provider: s.meeting_provider ?? '',
          meeting_link: s.meeting_link ?? '',
        })) ?? [],
      });
      if (existingWorkshop.poster_url) {
        setPosterPreview(existingWorkshop.poster_url);
      }
    }
  }, [existingWorkshop, reset]);

  // Auto-generate slug from title
  const title = watch('title');
  const generateSlug = useCallback(() => {
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    setValue('slug', slug);
  }, [title, setValue]);

  const handlePosterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPosterFile(file);
      setPosterPreview(URL.createObjectURL(file));
    }
  };

  const createMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const payload = {
        ...data,
        price_amount: Math.round(data.price_amount * 100),
      };

      let workshop;
      if (isEditing) {
        workshop = await workshopService.update(id!, payload);
      } else {
        workshop = await workshopService.create(payload);
      }

      // Upload poster if selected
      if (posterFile) {
        await workshopService.uploadPoster(posterFile);
      }

      // Handle sessions
      if (data.sessions && data.sessions.length > 0) {
        for (const session of data.sessions) {
          if (session.start_at) {
            await workshopService.createSession(workshop.id, {
              start_at: session.start_at,
              end_at: session.end_at || undefined,
              timezone: session.timezone,
              capacity: session.capacity ?? null,
              meeting_provider: session.meeting_provider || null,
              meeting_link: session.meeting_link || null,
            });
          }
        }
      }

      return workshop;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workshops'] });
      navigate('/admin/services');
    },
  });

  const publishMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const payload = {
        ...data,
        price_amount: Math.round(data.price_amount * 100),
        visibility_status: 'public',
      };

      let workshop;
      if (isEditing) {
        workshop = await workshopService.update(id!, payload);
      } else {
        workshop = await workshopService.create(payload);
      }

      await workshopService.publish(workshop.id);

      if (posterFile) {
        await workshopService.uploadPoster(posterFile);
      }

      return workshop;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workshops'] });
      navigate('/admin/services');
    },
  });

  const onSaveDraft = handleSubmit((data: FormValues) => createMutation.mutate(data));
  const onPublish = handleSubmit((data: FormValues) => publishMutation.mutate(data));

  if (isEditing && loadingWorkshop) {
    return (
      <div className="p-6 lg:p-8">
        <div className="text-center py-12 text-gray-500">Loading workshop...</div>
      </div>
    );
  }

  const inputClass =
    'w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm';
  const labelClass = 'block text-sm font-medium text-gray-700 mb-1';
  const errorClass = 'text-xs text-red-500 mt-1';

  return (
    <div className="p-6 lg:p-8 max-w-4xl">
      <div className="mb-6">
        <button
          onClick={() => navigate('/admin/services')}
          className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4"
        >
          <ArrowLeft size={16} />
          Back to Services
        </button>
        <PageHeader
          title={isEditing ? 'Edit Service' : 'Create Service'}
          subtitle={isEditing ? 'Update workshop details' : 'Set up a new workshop or service'}
        />
      </div>

      <form className="space-y-8">
        {/* Basic Info */}
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Basic Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className={labelClass}>Title *</label>
              <input {...register('title')} className={inputClass} placeholder="e.g. Python Data Science Workshop" />
              {errors.title && <p className={errorClass}>{errors.title.message}</p>}
            </div>

            <div className="md:col-span-2">
              <label className={labelClass}>Subtitle</label>
              <input {...register('subtitle')} className={inputClass} placeholder="A brief tagline" />
            </div>

            <div>
              <label className={labelClass}>Slug *</label>
              <div className="flex gap-2">
                <input {...register('slug')} className={inputClass} placeholder="python-data-science" />
                <button
                  type="button"
                  onClick={generateSlug}
                  className="px-3 py-2 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors whitespace-nowrap"
                >
                  Auto
                </button>
              </div>
              {errors.slug && <p className={errorClass}>{errors.slug.message}</p>}
            </div>

            <div>
              <label className={labelClass}>Service Type *</label>
              <select {...register('service_type')} className={inputClass}>
                {SERVICE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </option>
                ))}
              </select>
              {errors.service_type && <p className={errorClass}>{errors.service_type.message}</p>}
            </div>

            <div>
              <label className={labelClass}>Category</label>
              <input {...register('category')} className={inputClass} placeholder="e.g. Data Science, AI/ML" />
            </div>

            <div>
              <label className={labelClass}>Duration (minutes)</label>
              <input {...register('duration_minutes')} type="number" className={inputClass} placeholder="120" />
            </div>

            <div className="md:col-span-2">
              <label className={labelClass}>Short Description</label>
              <textarea
                {...register('short_description')}
                rows={2}
                className={inputClass}
                placeholder="Brief description for listing cards"
              />
            </div>

            <div className="md:col-span-2">
              <label className={labelClass}>Long Description</label>
              <textarea
                {...register('long_description')}
                rows={6}
                className={inputClass}
                placeholder="Detailed description with full workshop details..."
              />
            </div>
          </div>
        </section>

        {/* Poster Upload */}
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Poster Image</h2>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePosterChange}
            className="hidden"
          />
          {posterPreview ? (
            <div className="relative group">
              <img
                src={posterPreview}
                alt="Poster preview"
                className="w-full max-w-md h-48 object-cover rounded-lg border border-gray-200"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg text-white text-sm font-medium"
              >
                Change Image
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center w-full max-w-md h-48 border-2 border-dashed border-gray-300 rounded-lg hover:border-indigo-400 hover:bg-indigo-50/50 transition-colors"
            >
              <ImageIcon size={32} className="text-gray-400 mb-2" />
              <span className="text-sm text-gray-500">Click to upload poster image</span>
              <span className="text-xs text-gray-400 mt-1">PNG, JPG up to 5MB</span>
            </button>
          )}
        </section>

        {/* Pricing */}
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Pricing & Capacity</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Price (in Rupees) *</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">{'\u20B9'}</span>
                <input
                  {...register('price_amount')}
                  type="number"
                  step="0.01"
                  min="0"
                  className={`${inputClass} pl-8`}
                  placeholder="499"
                />
              </div>
              {errors.price_amount && <p className={errorClass}>{errors.price_amount.message}</p>}
            </div>

            <div>
              <label className={labelClass}>Currency</label>
              <select {...register('currency')} className={inputClass}>
                <option value="INR">INR</option>
                <option value="USD">USD</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Max Seats</label>
              <input {...register('max_seats')} type="number" className={inputClass} placeholder="50" />
            </div>
          </div>
        </section>

        {/* Audience */}
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Audience & Prerequisites</h2>
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Prerequisites</label>
              <textarea
                {...register('prerequisites')}
                rows={3}
                className={inputClass}
                placeholder="What should attendees know beforehand?"
              />
            </div>
            <div>
              <label className={labelClass}>Who Should Attend</label>
              <textarea
                {...register('who_should_attend')}
                rows={3}
                className={inputClass}
                placeholder="Target audience description"
              />
            </div>
          </div>
        </section>

        {/* Instructor */}
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Instructor</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Instructor Name</label>
              <input {...register('instructor_name')} className={inputClass} placeholder="John Doe" />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Instructor Bio</label>
              <textarea
                {...register('instructor_bio')}
                rows={3}
                className={inputClass}
                placeholder="Brief bio of the instructor"
              />
            </div>
          </div>
        </section>

        {/* Sessions */}
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Sessions</h2>
            <button
              type="button"
              onClick={() =>
                append({
                  start_at: '',
                  end_at: '',
                  timezone: 'Asia/Kolkata',
                  capacity: undefined,
                  meeting_provider: '',
                  meeting_link: '',
                })
              }
              className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <Plus size={16} />
              Add Session
            </button>
          </div>

          {fields.length === 0 && (
            <p className="text-sm text-gray-500 text-center py-6">
              No sessions added yet. Add a session to schedule your workshop.
            </p>
          )}

          <div className="space-y-4">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="border border-gray-200 rounded-lg p-4 relative"
              >
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="absolute top-3 right-3 p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Trash2 size={16} />
                </button>

                <p className="text-sm font-medium text-gray-700 mb-3">Session {index + 1}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Start Date & Time *</label>
                    <input
                      {...register(`sessions.${index}.start_at`)}
                      type="datetime-local"
                      className={inputClass}
                    />
                    {errors.sessions?.[index]?.start_at && (
                      <p className={errorClass}>{errors.sessions[index]?.start_at?.message}</p>
                    )}
                  </div>

                  <div>
                    <label className={labelClass}>End Date & Time</label>
                    <input
                      {...register(`sessions.${index}.end_at`)}
                      type="datetime-local"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Meeting Provider</label>
                    <select {...register(`sessions.${index}.meeting_provider`)} className={inputClass}>
                      <option value="">Select provider</option>
                      {MEETING_PROVIDERS.map((p) => (
                        <option key={p} value={p}>
                          {p.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Meeting Link</label>
                    <input
                      {...register(`sessions.${index}.meeting_link`)}
                      className={inputClass}
                      placeholder="https://zoom.us/j/..."
                    />
                    {errors.sessions?.[index]?.meeting_link && (
                      <p className={errorClass}>{errors.sessions[index]?.meeting_link?.message}</p>
                    )}
                  </div>

                  <div>
                    <label className={labelClass}>Capacity</label>
                    <input
                      {...register(`sessions.${index}.capacity`)}
                      type="number"
                      className={inputClass}
                      placeholder="50"
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Timezone</label>
                    <input
                      {...register(`sessions.${index}.timezone`)}
                      className={inputClass}
                      placeholder="Asia/Kolkata"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Settings */}
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Settings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Visibility Status</label>
              <select {...register('visibility_status')} className={inputClass}>
                {VISIBILITY_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {v.charAt(0).toUpperCase() + v.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-6 pt-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  {...register('recording_enabled')}
                  type="checkbox"
                  className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                />
                <span className="text-sm text-gray-700">Recording Enabled</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  {...register('certificate_enabled')}
                  type="checkbox"
                  className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                />
                <span className="text-sm text-gray-700">Certificate Enabled</span>
              </label>
            </div>
          </div>
        </section>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pb-8">
          <button
            type="button"
            onClick={() => navigate('/admin/services')}
            className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSaveDraft}
            disabled={isSubmitting || createMutation.isPending}
            className="px-5 py-2.5 text-sm font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors disabled:opacity-50"
          >
            {createMutation.isPending ? 'Saving...' : 'Save as Draft'}
          </button>
          <button
            type="button"
            onClick={onPublish}
            disabled={isSubmitting || publishMutation.isPending}
            className="px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
          >
            {publishMutation.isPending ? 'Publishing...' : 'Publish'}
          </button>
        </div>

        {/* Error display */}
        {(createMutation.isError || publishMutation.isError) && (
          <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg text-sm mb-4">
            Failed to save. Please check your inputs and try again.
          </div>
        )}
      </form>
    </div>
  );
}
