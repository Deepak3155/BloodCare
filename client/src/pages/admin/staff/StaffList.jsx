import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Table } from '../../../components/ui/Table';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Shield } from 'lucide-react';
import api from '../../../services/api';
import useAuthStore from '../../../store/authStore';

const StaffList = () => {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuthStore();
  const role = user?.role;

  useEffect(() => {
    const fetchStaff = async () => {
      try {
        const res = await api.get('/staff');
        // Handle standard pagination response structure
        const items = res.data.data.items || res.data.data || [];
        setStaff(items);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchStaff();
  }, []);

  if (loading) return <LoadingSpinner text="Loading staff directory..." />;

  const columns = [
    { header: 'Name', accessor: (row) => `${row.userId?.firstName} ${row.userId?.lastName}` },
    { header: 'Role', accessor: (row) => <Badge variant="primary">{row.role}</Badge> },
    { header: 'Email', accessor: (row) => row.userId?.email },
    { header: 'Blood Bank ID', accessor: (row) => row.bloodBankId || 'Global' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Staff Management</h2>
          <p className="text-gray-500 text-sm">
            {role === 'SUPER_ADMIN' ? 'Global staff directory' : 'Authorized branch staff'}
          </p>
        </div>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Staff Directory</CardTitle>
        </CardHeader>
        <CardContent>
          {staff.length === 0 ? (
            <EmptyState icon={Shield} title="No staff found" description="There are no staff members to display." />
          ) : (
            <Table columns={columns} data={staff} />
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default StaffList;
