import { useState, useEffect } from 'react';
import { api } from './api';

// Loads a top list (tracks or artists) for the chosen time range
export const useTopItems = (endpoint, key) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [timeRange, setTimeRange] = useState('medium_term');

  useEffect(() => {
    // Ignore a slow response that arrives after the user picked another range
    let ignore = false;
    setLoading(true);
    setError(null);
    api.get(endpoint, { time_range: timeRange, limit: 50 })
      .then((response) => { if (!ignore) setItems(response.data[key] || []); })
      .catch((err) => { if (!ignore) setError(err.message || 'Failed to load data'); })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [endpoint, key, timeRange]);

  return { items, loading, error, timeRange, setTimeRange };
};
