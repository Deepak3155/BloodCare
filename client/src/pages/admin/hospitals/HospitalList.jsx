import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Table } from '../../../components/ui/Table';
import { LoadingSpinner } from '../../../components/ui/LoadingSpinner';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Building } from 'lucide-react';
import api from '../../../services/api';

const HospitalList = () => {
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHospitals = async () => {
      try {
        const res = await api.get('/hospitals');
        const items = res.data.data.items || res.data.data || [];
        setHospitals(items);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchHospitals();
  }, []);

  if (loading) return <LoadingSpinner text="Loading hospitals..." />;

  const columns = [
    { header: 'Hospital Name', accessor: 'name' },
    { header: 'License Number', accessor: 'licenseNumber' },
    { header: 'Contact Phone', accessor: 'contactPhone' },
    { header: 'Status', accessor: (row) => row.verificationStatus || 'ACTIVE' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900">Hospital Management</h2>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Registered Hospitals</CardTitle>
        </CardHeader>
        <CardContent>
          {hospitals.length === 0 ? (
            <EmptyState icon={Building} title="No hospitals found" description="There are no partner hospitals registered." />
          ) : (
            <Table columns={columns} data={hospitals} />
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default HospitalList;
