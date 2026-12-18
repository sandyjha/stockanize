import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function BackButton({
  to,
  fallback = '/warehouse',
  label = 'Back',
  onClick,
  className = '',
  testId = 'highlighted-back-button',
}) {
  const navigate = useNavigate();

  function handleClick() {
    if (onClick) {
      onClick();
      return;
    }
    if (to) {
      navigate(to);
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(fallback);
  }

  return (
    <Button
      type="button"
      size="sm"
      onClick={handleClick}
      data-testid={testId}
      className={`h-8 px-3.5 text-xs font-semibold gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm ring-1 ring-indigo-700/20 transition-colors ${className}`}
    >
      <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2.25} />
      <span>{label}</span>
    </Button>
  );
}
