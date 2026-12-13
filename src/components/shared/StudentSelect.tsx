import { useState, useEffect } from 'react';
import { Search, Loader2, User } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

interface Student {
  id: string;
  name: string;
  nis?: string;
  class_name?: string;
  gender?: string;
}

interface StudentSelectProps {
  value: string;
  onChange: (studentId: string, student?: Student) => void;
  label?: string;
  placeholder?: string;
  error?: string;
}

export function StudentSelect({ value, onChange, label = 'Nama Siswa', placeholder = 'Cari nama siswa...', error }: StudentSelectProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<Student | null>(null);

  useEffect(() => {
    loadStudents();
  }, []);

  async function loadStudents() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('students')
        .select('id, name, nis, class_name, gender')
        .eq('status', 'aktif')
        .order('name', { ascending: true });
      
      if (error) throw error;
      setStudents(data || []);
    } catch (err) {
      console.error('Gagal memuat data siswa:', err);
    } finally {
      setLoading(false);
    }
  }

  const filtered = students.filter(s =>
    !search || 
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.nis?.toLowerCase().includes(search.toLowerCase()) ||
    s.class_name?.toLowerCase().includes(search.toLowerCase())
  );

  function handleSelect(student: Student) {
    setSelected(student);
    setSearch(student.name);
    setIsOpen(false);
    onChange(student.id, student);
  }

  function handleClear() {
    setSelected(null);
    setSearch('');
    setIsOpen(false);
    onChange('', undefined);
  }

  return (
    <div className="space-y-1">
      {label && <Label>{label}</Label>}
      <div className="relative">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder={placeholder}
            className="pl-10 pr-10"
          />
          {selected && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              ×
            </button>
          )}
        </div>

        {isOpen && !loading && filtered.length > 0 && (
          <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {filtered.map((student) => (
              <button
                key={student.id}
                type="button"
                onClick={() => handleSelect(student)}
                className={cn(
                  'w-full px-3 py-2 text-left hover:bg-muted flex items-center gap-3 transition-colors',
                  selected?.id === student.id && 'bg-emerald-50'
                )}
              >
                <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{student.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {student.nis && `NIS: ${student.nis}`}
                    {student.nis && student.class_name && ' • '}
                    {student.class_name && `Kelas: ${student.class_name}`}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        {isOpen && !loading && filtered.length === 0 && (
          <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg p-3 text-center text-sm text-muted-foreground">
            Tidak ada siswa ditemukan
          </div>
        )}

        {loading && (
          <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg p-3 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm text-muted-foreground">Memuat data siswa...</span>
          </div>
        )}
      </div>

      {selected && (
        <div className="flex flex-wrap gap-2 mt-1">
          {selected.nis && (
            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
              NIS: {selected.nis}
            </span>
          )}
          {selected.class_name && (
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
              Kelas: {selected.class_name}
            </span>
          )}
          {selected.gender && (
            <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
              {selected.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
            </span>
          )}
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}