import { useState } from 'react';

/**
 * Renders a dynamic form from a JSON schema (fields array).
 * Props: { fields, onSubmit, submitLabel, loading }
 */
export default function DynamicFormRenderer({ fields = [], onSubmit, submitLabel = 'Submit', loading = false }) {
  const [formData, setFormData] = useState({});

  const handleChange = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit?.(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-md">
      {fields.map((field) => (
        <div key={field.name} className="input-group">
          <label className="input-label">
            {field.label} {field.required && <span style={{ color: 'var(--danger-400)' }}>*</span>}
          </label>
          {field.type === 'textarea' ? (
            <textarea
              className="input-field"
              value={formData[field.name] || ''}
              onChange={(e) => handleChange(field.name, e.target.value)}
              placeholder={field.placeholder || ''}
              required={field.required}
            />
          ) : field.type === 'select' ? (
            <select
              className="input-field"
              value={formData[field.name] || ''}
              onChange={(e) => handleChange(field.name, e.target.value)}
              required={field.required}
            >
              <option value="">Select...</option>
              {(field.options || []).map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          ) : field.type === 'checkbox' ? (
            <label className="flex items-center gap-sm" style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={formData[field.name] || false}
                onChange={(e) => handleChange(field.name, e.target.checked)}
              />
              <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{field.placeholder || field.label}</span>
            </label>
          ) : (
            <input
              className="input-field"
              type={field.type || 'text'}
              value={formData[field.name] || ''}
              onChange={(e) => handleChange(field.name, e.target.value)}
              placeholder={field.placeholder || ''}
              required={field.required}
              min={field.validation?.min}
              max={field.validation?.max}
            />
          )}
        </div>
      ))}
      <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ marginTop: '8px' }}>
        {loading ? <div className="loader-spinner" style={{ width: 20, height: 20, borderWidth: 2 }} /> : submitLabel}
      </button>
    </form>
  );
}
