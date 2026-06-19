((window) => {
    'use strict';

    let doughnutChart = null;
    let trendChart = null;

    const COLORS = {
        food: '#FF5E7E',
        transport: '#2E90FA',
        entertainment: '#FDB022',
        education: '#7F56D9',
        shopping: '#FD853A',
        health: '#12B76A',
        others: '#98A2B3'
    };

    const AppCharts = {
        destroyCharts() {
            if (doughnutChart) doughnutChart.destroy();
            if (trendChart) trendChart.destroy();
            doughnutChart = null;
            trendChart = null;
        },

        renderCategoryChart(canvasId, expenses, isDarkMode) {
            const ctx = document.getElementById(canvasId);
            if (!ctx) return;

            const categoryTotals = {};
            expenses.forEach(exp => {
                const cat = exp.category.toLowerCase();
                categoryTotals[cat] = (categoryTotals[cat] || 0) + exp.amount;
            });

            const labels = Object.keys(categoryTotals).map(cat => cat.charAt(0).toUpperCase() + cat.slice(1));
            const data = Object.values(categoryTotals);
            const backgroundColors = Object.keys(categoryTotals).map(cat => COLORS[cat] || '#CBD5E1');

            if (doughnutChart) doughnutChart.destroy();

            if (data.length === 0) {
                doughnutChart = new Chart(ctx, {
                    type: 'doughnut',
                    data: {
                        labels: ['No Data'],
                        datasets: [{
                            data: [1],
                            backgroundColor: [isDarkMode ? '#344054' : '#F2F4F7']
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false }, tooltip: { enabled: false } },
                        cutout: '75%'
                    }
                });
                return;
            }

            const textCol = isDarkMode ? '#F2F4F7' : '#1D2939';

            doughnutChart = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels,
                    datasets: [{
                        data,
                        backgroundColor: backgroundColors,
                        borderWidth: isDarkMode ? 2 : 1,
                        borderColor: isDarkMode ? '#1D2939' : '#FFFFFF'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                color: textCol,
                                boxWidth: 10,
                                font: { family: 'Outfit, sans-serif', size: 11 }
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: (context) => {
                                    const value = context.raw;
                                    const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                    const percentage = ((value / total) * 100).toFixed(1);
                                    return ` RM ${value.toFixed(2)} (${percentage}%)`;
                                }
                            }
                        }
                    },
                    cutout: '70%'
                }
            });
        },

        renderTrendChart(canvasId, expenses, isDarkMode) {
            const ctx = document.getElementById(canvasId);
            if (!ctx || !window.dayjs) return;

            const dayjs = window.dayjs;
            const last7Days = Array.from({ length: 7 }, (_, i) => dayjs().subtract(6 - i, 'day').format('YYYY-MM-DD'));
            
            const dailyTotals = {};
            last7Days.forEach(date => dailyTotals[date] = 0);
            expenses.forEach(exp => {
                const expDate = dayjs(exp.date).format('YYYY-MM-DD');
                if (dailyTotals.hasOwnProperty(expDate)) {
                    dailyTotals[expDate] += exp.amount;
                }
            });

            const labels = last7Days.map(date => dayjs(date).format('ddd D'));
            const data = Object.values(dailyTotals);

            if (trendChart) trendChart.destroy();

            const textCol = isDarkMode ? '#98A2B3' : '#667085';
            const gridCol = isDarkMode ? '#344054' : '#F2F4F7';

            trendChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels,
                    datasets: [{
                        label: 'Spent (RM)',
                        data,
                        backgroundColor: '#7F56D9',
                        borderRadius: 6,
                        borderSkipped: false
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (context) => ` RM ${context.raw.toFixed(2)}`
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { display: false },
                            ticks: { color: textCol, font: { family: 'Outfit, sans-serif', size: 10 } }
                        },
                        y: {
                            grid: { color: gridCol, drawBorder: false },
                            ticks: {
                                color: textCol,
                                font: { family: 'Outfit, sans-serif', size: 10 },
                                callback: (value) => 'RM ' + value
                            }
                        }
                    }
                }
            });
        }
    };

    window.AppCharts = AppCharts;

})(window);
