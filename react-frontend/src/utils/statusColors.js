const STATUS_STYLES = {
  // Permit statuses
  Compliant:           { bg: '#D1FAE5', text: '#065F46' },
  Incomplete:          { bg: '#FEE2E2', text: '#7F1D1D' },
  Expired:             { bg: '#FEE2E2', text: '#7F1D1D' },
  Revoked:             { bg: '#FEE2E2', text: '#7F1D1D' },
  Pending:             { bg: '#FEF3C7', text: '#78350F' },
  'For Review':        { bg: '#FEF3C7', text: '#78350F' },
  'For review':        { bg: '#FEF3C7', text: '#78350F' },
  'Needs Review':      { bg: '#FEF3C7', text: '#78350F' },
  'Needs review':      { bg: '#FEF3C7', text: '#78350F' },
  'No permit record':  { bg: '#F3F4F6', text: '#374151' },
  'No Permit Record':  { bg: '#F3F4F6', text: '#374151' },
  // Building statuses
  Verified:            { bg: '#D1FAE5', text: '#065F46' },
  Active:              { bg: '#D1FAE5', text: '#065F46' },
  'Under Construction':{ bg: '#DBEAFE', text: '#1E3A8A' },
  'Under Renovation':  { bg: '#DBEAFE', text: '#1E3A8A' },
  Condemned:           { bg: '#FEE2E2', text: '#7F1D1D' },
  Demolished:          { bg: '#F3F4F6', text: '#374151' },
  'Temporarily Closed':{ bg: '#FEF3C7', text: '#78350F' },
  // Findings / compliance / general
  Open:     { bg: '#FEE2E2', text: '#7F1D1D' },
  Resolved: { bg: '#D1FAE5', text: '#065F46' },
  Missing:  { bg: '#FEE2E2', text: '#7F1D1D' },
  Inactive: { bg: '#F3F4F6', text: '#374151' },
  Pass:     { bg: '#D1FAE5', text: '#065F46' },
  Fail:     { bg: '#FEE2E2', text: '#7F1D1D' },
  Verified_doc: { bg: '#D1FAE5', text: '#065F46' },
}

export function statusStyle(status) {
  return STATUS_STYLES[status] || { bg: '#F3F4F6', text: '#374151' }
}
