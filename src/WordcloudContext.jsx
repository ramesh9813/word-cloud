import React, { createContext, useContext, useState } from 'react';

// Create the context
const WordcloudContext = createContext();

// Custom hook to use the context
export const useWordcloud = () => {
  return useContext(WordcloudContext);
};

// Provider component to wrap the app with context
export const WordcloudProvider = ({ children }) => {
  const [wordcloudData, setWordcloudData] = useState([]);
  const [filters, setFilters] = useState({
    showArticles: true,
    showPrepositions: true,
    showPronouns: true,
    showNouns: true,
    showTechnical: true,
  });

  const updateWordcloudData = (newData) => {
    setWordcloudData(newData); // Update the data in the context
  };

  const updateFilters = (partial) => {
    setFilters((prev) => ({ ...prev, ...partial }));
  };

  return (
    <WordcloudContext.Provider value={{ wordcloudData, updateWordcloudData, filters, updateFilters }}>
      {children}
    </WordcloudContext.Provider>
  );
};
