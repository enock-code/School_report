import { useState, useEffect } from 'react';
import axios from 'axios';
import { Save, Upload, DollarSign, Lock } from 'lucide-react';

const Settings = () => {
  const [settings, setSettings] = useState({ schoolName: '', schoolAddress: '', principalName: '', contactEmail: '', contactPhone: '' });
  const [gradingScale, setGradingScale] = useState([]);
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [financialSettings, setFinancialSettings] = useState({ require_fee_for_report: false });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [settingsRes, gradingRes, termsRes, financialRes] = await Promise.all([
        axios.get('/api/terms/school-settings'),
        axios.get('/api/terms/grading-scale'),
        axios.get('/api/terms'),
        axios.get('/api/finance/settings')
      ]);
      const raw = settingsRes.data || {};
      setSettings({
        schoolName: raw.school_name || '',
        schoolAddress: raw.school_address || '',
        schoolLogo: raw.school_logo || '',
        principalName: raw.principal_name || '',
        contactEmail: raw.contact_email || '',
        contactPhone: raw.contact_phone || ''
      });
      setGradingScale(gradingRes.data);
      setTerms(termsRes.data);
      setFinancialSettings(financialRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFinancialSettings = async () => {
    try {
      await axios.put('/api/finance/settings', financialSettings);
      setMessage('Financial settings saved successfully!');
    } catch (err) {
      setMessage('Error saving financial settings');
    }
  };

  const handleSaveSettings = async () => {
    setMessage('');
    try {
      await axios.put('/api/terms/school-settings', settings);
      setMessage('Settings saved successfully!');
    } catch (err) {
      setMessage('Error saving settings');
    }
  };

  const handleAddTerm = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    try {
      await axios.post('/api/terms', {
        name: formData.get('name'),
        academicYear: formData.get('academicYear'),
        term: parseInt(formData.get('term')),
        startDate: formData.get('startDate'),
        endDate: formData.get('endDate')
      });
      e.target.reset();
      fetchData();
    } catch (err) {
      alert('Error creating term');
    }
  };

  const handleAddGrade = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    try {
      await axios.post('/api/terms/grading-scale', {
        minMarks: parseInt(formData.get('minMarks')),
        maxMarks: parseInt(formData.get('maxMarks')),
        grade: formData.get('grade'),
        points: parseFloat(formData.get('points')),
        description: formData.get('description')
      });
      e.target.reset();
      fetchData();
    } catch (err) {
      alert('Error adding grade');
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <h2>Settings</h2>
        <p>Manage system settings</p>
      </div>

      {message && <div className={`alert ${message.includes('Error') ? 'alert-error' : 'alert-success'}`}>{message}</div>}

      <div className="card">
        <div className="card-header">
          <h3>School Settings</h3>
        </div>
        <div className="form-group">
          <label className="form-label">School Name</label>
          <input className="form-input" value={settings.schoolName} onChange={e => setSettings({ ...settings, schoolName: e.target.value })} />
        </div>
        <div className="form-group">
          <label className="form-label">School Address</label>
          <textarea className="form-input" value={settings.schoolAddress} onChange={e => setSettings({ ...settings, schoolAddress: e.target.value })} rows={3} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div className="form-group">
            <label className="form-label">Principal Name</label>
            <input className="form-input" value={settings.principalName} onChange={e => setSettings({ ...settings, principalName: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Contact Email</label>
            <input className="form-input" value={settings.contactEmail} onChange={e => setSettings({ ...settings, contactEmail: e.target.value })} />
          </div>
        </div>
        <button className="btn btn-primary" onClick={handleSaveSettings}>
          <Save size={18} /> Save Settings
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Academic Terms</h3>
        </div>
        <form onSubmit={handleAddTerm} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginBottom: '20px' }}>
          <input className="form-input" name="name" placeholder="Term Name" required />
          <input className="form-input" name="academicYear" placeholder="Year (e.g. 2026)" required />
          <input className="form-input" name="term" type="number" placeholder="Term (1-3)" required />
          <input className="form-input" name="startDate" type="date" required />
          <input className="form-input" name="endDate" type="date" required />
          <button type="submit" className="btn btn-primary">Add Term</button>
        </form>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Year</th>
                <th>Term</th>
                <th>Dates</th>
              </tr>
            </thead>
            <tbody>
              {terms.map(term => (
                <tr key={term.id}>
                  <td>{term.name}</td>
                  <td>{term.academic_year}</td>
                  <td>{term.term}</td>
                  <td>{term.start_date} - {term.end_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Grading Scale</h3>
        </div>
        <form onSubmit={handleAddGrade} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '12px', marginBottom: '20px' }}>
          <input className="form-input" name="minMarks" type="number" placeholder="Min Marks" required />
          <input className="form-input" name="maxMarks" type="number" placeholder="Max Marks" required />
          <input className="form-input" name="grade" placeholder="Grade (A-F)" required />
          <input className="form-input" name="points" type="number" step="0.01" placeholder="Points" required />
          <input className="form-input" name="description" placeholder="Description" required />
          <button type="submit" className="btn btn-primary">Add Grade</button>
        </form>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Grade</th>
                <th>Min Marks</th>
                <th>Max Marks</th>
                <th>Points</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {gradingScale.map(grade => (
                <tr key={grade.id}>
                  <td><strong>{grade.grade}</strong></td>
                  <td>{grade.min_marks}</td>
                  <td>{grade.max_marks}</td>
                  <td>{grade.points}</td>
                  <td>{grade.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>
            <DollarSign size={20} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
            Financial Control
          </h3>
        </div>
        
        <div style={{ padding: '20px' }}>
          <div style={{ 
            background: financialSettings.require_fee_for_report ? 'var(--secondary)' : 'var(--bg-light)',
            padding: '20px',
            borderRadius: '12px',
            border: '1px solid var(--border)',
            marginBottom: '20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '16px' }}>Require Monthly Fee Payment to View Report Card</h4>
                <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
                  {financialSettings.require_fee_for_report 
                    ? 'Students must pay all monthly fees to access their report cards'
                    : 'All students can access report cards regardless of payment status'
                  }
                </p>
              </div>
              <label style={{ position: 'relative', display: 'inline-block', width: '50px', height: '26px' }}>
                <input
                  type="checkbox"
                  checked={financialSettings.require_fee_for_report}
                  onChange={(e) => setFinancialSettings({ ...financialSettings, require_fee_for_report: e.target.checked })}
                  style={{ opacity: 0, width: 0, height: 0 }}
                />
                <span style={{
                  position: 'absolute',
                  cursor: 'pointer',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: financialSettings.require_fee_for_report ? 'var(--primary)' : '#ccc',
                  borderRadius: '34px',
                  transition: '0.4s'
                }} />
                <span style={{
                  position: 'absolute',
                  content: '""',
                  height: '18px',
                  width: '18px',
                  left: financialSettings.require_fee_for_report ? '29px' : '3px',
                  bottom: '4px',
                  backgroundColor: 'white',
                  borderRadius: '50%',
                  transition: '0.4s'
                }} />
              </label>
            </div>
          </div>

          <button className="btn btn-primary" onClick={handleFinancialSettings}>
            <Save size={18} /> Save Financial Settings
          </button>
        </div>
      </div>
    </div>
  );
};

export default Settings;