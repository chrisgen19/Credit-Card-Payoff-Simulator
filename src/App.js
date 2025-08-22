import React, { useState, useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';

// Helper function to format numbers as currency
const currencyFormatter = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});

// InputField component for consistent styling
const InputField = ({ id, label, value, onChange, type = 'text', placeholder = ' ' }) => (
    <div className="relative">
        <input
            type={type}
            id={id}
            value={value}
            onChange={onChange}
            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition peer"
            placeholder={placeholder}
        />
        <label
            htmlFor={id}
            className="absolute left-4 top-3 text-slate-500 pointer-events-none transition-all duration-200 ease-out 
                       peer-placeholder-shown:top-3 peer-placeholder-shown:text-base 
                       peer-focus:-top-2.5 peer-focus:text-sm peer-focus:text-indigo-600 peer-focus:bg-white peer-focus:px-1
                       peer-[&:not(:placeholder-shown)]:-top-2.5 peer-[&:not(:placeholder-shown)]:text-sm peer-[&:not(:placeholder-shown)]:bg-white peer-[&:not(:placeholder-shown)]:px-1"
        >
            {label}
        </label>
    </div>
);

// SummaryCard component for displaying key metrics
const SummaryCard = ({ title, value }) => (
    <div className="bg-slate-100 p-4 rounded-lg">
        <h3 className="text-sm font-medium text-slate-500">{title}</h3>
        <p className="text-2xl font-bold text-indigo-600">{value}</p>
    </div>
);

export default function App() {
    // --- State Management ---
    const [balance, setBalance] = useState('18200');
    const [displayBalance, setDisplayBalance] = useState('18,200');
    const [interestRate, setInterestRate] = useState('3');
    const [monthlyPayment, setMonthlyPayment] = useState('2400');
    const [recurringPayment, setRecurringPayment] = useState('500'); // New state for recurring payments
    const [daysBeforePayment, setDaysBeforePayment] = useState('21');
    const [daysAfterPayment, setDaysAfterPayment] = useState('10');

    const [results, setResults] = useState(null);
    const [activeTab, setActiveTab] = useState('chart');

    // --- Refs for Chart.js ---
    const chartRef = useRef(null);
    const chartInstanceRef = useRef(null);

    // --- Input Handlers with Formatting ---
    const handleBalanceChange = (e) => {
        const { value } = e.target;
        // Remove non-numeric characters except for one decimal point
        let numericValue = value.replace(/[^0-9.]/g, '');
        const parts = numericValue.split('.');
        if (parts.length > 2) {
            numericValue = parts[0] + '.' + parts.slice(1).join('');
        }
        
        setBalance(numericValue); // Store the raw numeric string

        // Format for display
        if (numericValue) {
            const [integerPart, decimalPart] = numericValue.split('.');
            // Ensure integerPart is a valid number before calling toLocaleString
            const formattedInteger = integerPart ? parseInt(integerPart, 10).toLocaleString('en-US') : '0';
            setDisplayBalance(decimalPart !== undefined ? `${formattedInteger}.${decimalPart}` : formattedInteger);
        } else {
            setDisplayBalance('');
        }
    };

    // --- Calculation Logic ---
    const calculatePayoff = () => {
        const initialBalance = parseFloat(balance);
        const monthlyInterestRate = parseFloat(interestRate) / 100;
        const payment = parseFloat(monthlyPayment);
        const recurring = parseFloat(recurringPayment) || 0; // Get recurring payment, default to 0
        const daysBefore = parseInt(daysBeforePayment, 10);
        const daysAfter = parseInt(daysAfterPayment, 10);

        if (isNaN(initialBalance) || isNaN(monthlyInterestRate) || isNaN(payment) || isNaN(daysBefore) || isNaN(daysAfter) || initialBalance <= 0 || payment <= 0) {
            alert('Please enter valid, positive numbers in all fields.');
            return;
        }

        const calculateInterest = (bal, rate, dBefore, dAfter, pay) => {
            const interestPart1 = (bal * rate / 30) * dBefore;
            const remainingBalance = bal - pay;
            if (remainingBalance <= 0) return interestPart1;
            const interestPart2 = (remainingBalance * rate / 30) * dAfter;
            return interestPart1 + interestPart2;
        };
        
        // Check if payment can cover interest + new charges
        const firstMonthBalanceWithRecurring = initialBalance + recurring;
        const firstMonthInterest = calculateInterest(firstMonthBalanceWithRecurring, monthlyInterestRate, daysBefore, daysAfter, payment);
        if (payment <= firstMonthInterest + recurring) {
            alert('Warning: Your monthly payment does not cover the interest and new recurring charges. The debt will continue to grow.');
            return;
        }

        let currentBalance = initialBalance;
        let totalInterestPaid = 0;
        let month = 0;
        const schedule = [];
        const chartLabels = ['Start'];
        const chartData = [initialBalance];

        while (currentBalance > 0 && month < 1200) { // Safety break at 100 years
            month++;
            const startOfMonthBalance = currentBalance;
            // Add recurring payment to the balance at the start of the new billing cycle
            const balanceWithRecurring = startOfMonthBalance + recurring;

            const interestThisMonth = calculateInterest(balanceWithRecurring, monthlyInterestRate, daysBefore, daysAfter, payment);
            
            let paymentThisMonth = payment;
            // Check for final payment
            if (balanceWithRecurring + interestThisMonth < payment) {
                paymentThisMonth = balanceWithRecurring + interestThisMonth;
            }

            totalInterestPaid += interestThisMonth;
            const endOfMonthBalance = balanceWithRecurring + interestThisMonth - paymentThisMonth;
            currentBalance = endOfMonthBalance > 0 ? endOfMonthBalance : 0;

            schedule.push({
                month,
                startBalance: startOfMonthBalance,
                interest: interestThisMonth,
                payment: paymentThisMonth,
                endBalance: currentBalance,
            });
            chartLabels.push(`Month ${month}`);
            chartData.push(currentBalance);
        }

        setResults({ schedule, totalInterestPaid, initialBalance, months: month, chartLabels, chartData });
        setActiveTab('chart');
    };
    
    const handleSubmit = (e) => {
        e.preventDefault();
        calculatePayoff();
    };

    // --- Effects ---
    // Initial calculation on component mount
    useEffect(() => {
        calculatePayoff();
    }, []);

    // Effect to update the chart when results change
    useEffect(() => {
        if (results && chartRef.current) {
            if (chartInstanceRef.current) {
                chartInstanceRef.current.destroy();
            }
            const ctx = chartRef.current.getContext('2d');
            chartInstanceRef.current = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: results.chartLabels,
                    datasets: [{
                        label: 'Outstanding Balance (PHP)',
                        data: results.chartData,
                        borderColor: 'rgb(79, 70, 229)',
                        backgroundColor: 'rgba(79, 70, 229, 0.1)',
                        fill: true,
                        tension: 0.1,
                    }],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                callback: (value) => currencyFormatter.format(value),
                            },
                        },
                    },
                    plugins: {
                        tooltip: {
                            callbacks: {
                                label: (context) => `${context.dataset.label || ''}: ${currencyFormatter.format(context.parsed.y)}`,
                            },
                        },
                    },
                },
            });
        }
        return () => {
            if (chartInstanceRef.current) {
                chartInstanceRef.current.destroy();
            }
        };
    }, [results]);

    // --- Render Logic ---
    const getPayoffTime = () => {
        if (!results) return '';
        const { months } = results;
        const years = Math.floor(months / 12);
        const remainingMonths = months % 12;
        let timeText = '';
        if (years > 0) timeText += `${years} year${years > 1 ? 's' : ''} `;
        if (remainingMonths > 0) timeText += `${remainingMonths} month${remainingMonths > 1 ? 's' : ''}`;
        return timeText.trim() || 'Paid off';
    };

    return (
        <div className="bg-slate-50 text-slate-800 min-h-screen font-sans">
            <div className="container mx-auto p-4 md:p-8 max-w-7xl">
                <header className="text-center mb-8">
                    <h1 className="text-3xl md:text-4xl font-bold text-indigo-600">Credit Card Payoff Simulator</h1>
                    <p className="text-slate-500 mt-2">Forecast your debt-free date with this React-powered tool.</p>
                </header>

                <main className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-1 bg-white rounded-xl shadow-md p-6">
                        <h2 className="text-xl font-semibold mb-6 border-b pb-3 text-slate-700">Your Credit Card Details</h2>
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <InputField id="balance" label="Total Balance (PHP)" value={displayBalance} onChange={handleBalanceChange} />
                            <InputField id="interest-rate" label="Monthly Interest Rate (%)" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} type="number" />
                            <InputField id="monthly-payment" label="Monthly Payment (PHP)" value={monthlyPayment} onChange={(e) => setMonthlyPayment(e.target.value)} type="number" />
                            <InputField id="recurring-payment" label="Monthly Recurring Charges (PHP)" value={recurringPayment} onChange={(e) => setRecurringPayment(e.target.value)} type="number" />
                            
                            <div className="pt-4">
                                <h3 className="text-lg font-medium mb-4 text-slate-600">Billing Cycle Days</h3>
                                <div className="space-y-6">
                                    <InputField id="days-before-payment" label="Days: Statement to Payment" value={daysBeforePayment} onChange={(e) => setDaysBeforePayment(e.target.value)} type="number" />
                                    <InputField id="days-after-payment" label="Days: Payment to Cutoff" value={daysAfterPayment} onChange={(e) => setDaysAfterPayment(e.target.value)} type="number" />
                                </div>
                            </div>
                            
                            <button type="submit" className="w-full bg-indigo-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition transform hover:scale-105">
                                Calculate Payoff
                            </button>
                        </form>
                    </div>

                    <div className="lg:col-span-2 bg-white rounded-xl shadow-md p-6">
                        {!results ? (
                            <div className="flex flex-col items-center justify-center text-center h-full">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-indigo-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                </svg>
                                <h2 className="text-xl font-semibold text-slate-700">Your Forecast Awaits</h2>
                                <p className="text-slate-500 mt-2">Fill in your details to see your debt-free journey.</p>
                            </div>
                        ) : (
                            <div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 text-center">
                                    <SummaryCard title="Payoff Time" value={getPayoffTime()} />
                                    <SummaryCard title="Total Interest Paid" value={currencyFormatter.format(results.totalInterestPaid)} />
                                    <SummaryCard title="Total Paid" value={currencyFormatter.format(results.initialBalance + results.totalInterestPaid)} />
                                </div>

                                <div className="mb-4 border-b border-gray-200">
                                    <ul className="flex flex-wrap -mb-px text-sm font-medium text-center">
                                        <li className="mr-2">
                                            <button onClick={() => setActiveTab('chart')} className={`inline-block p-4 border-b-2 rounded-t-lg ${activeTab === 'chart' ? 'text-indigo-600 border-indigo-600' : 'border-transparent hover:text-gray-600 hover:border-gray-300'}`}>
                                                Balance Chart
                                            </button>
                                        </li>
                                        <li>
                                            <button onClick={() => setActiveTab('table')} className={`inline-block p-4 border-b-2 rounded-t-lg ${activeTab === 'table' ? 'text-indigo-600 border-indigo-600' : 'border-transparent hover:text-gray-600 hover:border-gray-300'}`}>
                                                Payment Schedule
                                            </button>
                                        </li>
                                    </ul>
                                </div>

                                <div className={activeTab === 'chart' ? '' : 'hidden'}>
                                    <div className="w-full h-80 md:h-96"><canvas ref={chartRef}></canvas></div>
                                </div>

                                <div className={activeTab === 'table' ? '' : 'hidden'}>
                                    <div className="h-96 overflow-auto">
                                        <table className="w-full text-sm text-left text-slate-500">
                                            <thead className="text-xs text-slate-700 uppercase bg-slate-100 sticky top-0">
                                                <tr>
                                                    <th scope="col" className="px-6 py-3">Month</th>
                                                    <th scope="col" className="px-6 py-3">Start Balance</th>
                                                    <th scope="col" className="px-6 py-3">Interest</th>
                                                    <th scope="col" className="px-6 py-3">Payment</th>
                                                    <th scope="col" className="px-6 py-3">End Balance</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {results.schedule.map(row => (
                                                    <tr key={row.month} className="bg-white border-b hover:bg-slate-50">
                                                        <td className="px-6 py-4 font-medium text-slate-900">{row.month}</td>
                                                        <td className="px-6 py-4">{currencyFormatter.format(row.startBalance)}</td>
                                                        <td className="px-6 py-4 text-red-600">{currencyFormatter.format(row.interest)}</td>
                                                        <td className="px-6 py-4 text-green-600">{currencyFormatter.format(row.payment)}</td>
                                                        <td className="px-6 py-4 font-semibold">{currencyFormatter.format(row.endBalance)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
