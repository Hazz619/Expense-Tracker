(function(window) {
    'use strict';

    var STORAGE_KEY_EXPENSES = 'expense_tracker_expenses';
    var STORAGE_KEY_BUDGET = 'expense_tracker_budget';
    var STORAGE_KEY_LOGS = 'expense_tracker_logs';

    var AppStorage = {
        // Retrieve expenses array from localStorage
        getExpenses: function() {
            try {
                var data = localStorage.getItem(STORAGE_KEY_EXPENSES);
                if (data) {
                    return JSON.parse(data);
                } else {
                    return [];
                }
            } catch (e) {
                console.error("Failed to read expenses from localStorage", e);
                return [];
            }
        },

        // Save expenses array to localStorage
        saveExpenses: function(expenses) {
            try {
                localStorage.setItem(STORAGE_KEY_EXPENSES, JSON.stringify(expenses));
                return true;
            } catch (e) {
                console.error("Failed to save expenses to localStorage", e);
                return false;
            }
        },

        // Find a specific expense by its ID using a standard loop
        getExpenseById: function(id) {
            var expenses = this.getExpenses();
            for (var i = 0; i < expenses.length; i++) {
                if (expenses[i].id === id) {
                    return expenses[i];
                }
            }
            return null;
        },

        // Add a new expense record after validation
        addExpense: function(expenseData) {
            var validation = this.validateExpense(expenseData);
            if (!validation.isValid) {
                return { success: false, errors: validation.errors };
            }

            var expenses = this.getExpenses();
            var now = new Date().toISOString();
            
            // Create a unique identifier
            var uniqueId = 'exp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);

            var newExpense = {
                id: uniqueId,
                amount: parseFloat(expenseData.amount),
                date: expenseData.date,
                category: expenseData.category,
                description: expenseData.description.trim(),
                createdAt: now,
                updatedAt: now
            };

            expenses.push(newExpense);
            this.saveExpenses(expenses);

            // Create an audit log if AppLogs is available
            if (window.AppLogs) {
                window.AppLogs.addLog('add', 'Added expense: RM ' + newExpense.amount.toFixed(2) + ' for ' + newExpense.category + ' (' + newExpense.description + ')', newExpense.id);
            }

            return { success: true, expense: newExpense };
        },

        // Edit/update an existing expense record
        updateExpense: function(id, expenseData) {
            var expenses = this.getExpenses();
            var index = -1;
            for (var i = 0; i < expenses.length; i++) {
                if (expenses[i].id === id) {
                    index = i;
                    break;
                }
            }

            if (index === -1) {
                return { success: false, errors: { general: 'Expense record not found' } };
            }

            var validation = this.validateExpense(expenseData);
            if (!validation.isValid) {
                return { success: false, errors: validation.errors };
            }

            var updatedExpense = {
                id: expenses[index].id,
                amount: parseFloat(expenseData.amount),
                date: expenseData.date,
                category: expenseData.category,
                description: expenseData.description.trim(),
                createdAt: expenses[index].createdAt,
                updatedAt: new Date().toISOString()
            };

            expenses[index] = updatedExpense;
            this.saveExpenses(expenses);

            if (window.AppLogs) {
                window.AppLogs.addLog('edit', 'Updated expense: changed to RM ' + updatedExpense.amount.toFixed(2) + ' for ' + updatedExpense.category + ' (' + updatedExpense.description + ')', id);
            }

            return { success: true, expense: updatedExpense };
        },

        // Delete an expense record
        deleteExpense: function(id) {
            var expenses = this.getExpenses();
            var index = -1;
            for (var i = 0; i < expenses.length; i++) {
                if (expenses[i].id === id) {
                    index = i;
                    break;
                }
            }

            if (index === -1) {
                return false;
            }

            var deletedExpense = expenses[index];
            expenses.splice(index, 1);
            this.saveExpenses(expenses);

            if (window.AppLogs) {
                window.AppLogs.addLog('delete', 'Deleted expense: RM ' + deletedExpense.amount.toFixed(2) + ' from category ' + deletedExpense.category, id);
            }

            return true;
        },

        // Validate user inputs
        validateExpense: function(data) {
            var errors = {};
            
            var amount = parseFloat(data.amount);
            if (isNaN(amount) || amount <= 0) {
                errors.amount = 'Amount must be a positive number';
            }

            if (!data.date || data.date.trim() === '') {
                errors.date = 'Date is required';
            } else if (window.dayjs && !window.dayjs(data.date).isValid()) {
                errors.date = 'Please enter a valid date';
            }

            var validCategories = ['food', 'transport', 'entertainment', 'education', 'shopping', 'health', 'others'];
            if (!data.category || validCategories.indexOf(data.category.toLowerCase()) === -1) {
                errors.category = 'Please select a valid category';
            }

            var description = data.description ? data.description.trim() : '';
            if (description === '') {
                errors.description = 'Description is required';
            } else if (description.length < 3) {
                errors.description = 'Description must be at least 3 characters long';
            }

            return {
                isValid: Object.keys(errors).length === 0,
                errors: errors
            };
        },

        // --- Monthly Budget setting ---
        getBudget: function() {
            try {
                var budget = localStorage.getItem(STORAGE_KEY_BUDGET);
                if (budget) {
                    return parseFloat(budget);
                } else {
                    return 1000.00; // Default budget limit goal
                }
            } catch (e) {
                return 1000.00;
            }
        },

        setBudget: function(amount) {
            var parsed = parseFloat(amount);
            if (isNaN(parsed) || parsed < 0) return false;
            try {
                localStorage.setItem(STORAGE_KEY_BUDGET, parsed.toFixed(2));
                if (window.AppLogs) {
                    window.AppLogs.addLog('settings', 'Changed monthly budget limit to RM ' + parsed.toFixed(2));
                }
                return true;
            } catch (e) {
                return false;
            }
        },

        // --- Export/Import Utilities ---
        exportData: function() {
            var expenses = this.getExpenses();
            var logs = window.AppLogs ? window.AppLogs.getLogs() : [];
            var budget = this.getBudget();

            var backup = {
                app: 'PersonalExpenseTracker',
                version: '1.0.0',
                exportedAt: new Date().toISOString(),
                budget: budget,
                expenses: expenses,
                logs: logs
            };

            return JSON.stringify(backup, null, 2);
        },

        importData: function(jsonData) {
            try {
                var data = JSON.parse(jsonData);
                if (data.app !== 'PersonalExpenseTracker' || !Array.isArray(data.expenses)) {
                    return { success: false, error: 'Invalid file format. Please upload a valid expense tracker backup.' };
                }

                // Save expenses
                this.saveExpenses(data.expenses);

                // Save budget if present
                if (typeof data.budget === 'number' && data.budget >= 0) {
                    this.setBudget(data.budget);
                }

                // Save logs if present
                if (window.AppLogs && Array.isArray(data.logs)) {
                    window.AppLogs.saveLogs(data.logs);
                }

                if (window.AppLogs) {
                    window.AppLogs.addLog('settings', 'Imported database backup (' + data.expenses.length + ' records)');
                }

                return { success: true, count: data.expenses.length };
            } catch (e) {
                return { success: false, error: 'Failed to parse JSON file' };
            }
        },

        // Seed data for testing
        getSeedData: function() {
            var today = new Date();
            var dateStr = function(daysAgo) {
                var d = new Date();
                d.setDate(today.getDate() - daysAgo);
                return d.toISOString().split('T')[0];
            };
            var timeStr = function(daysAgo, hoursOffset) {
                var d = new Date();
                d.setDate(today.getDate() - daysAgo);
                d.setHours(today.getHours() - hoursOffset);
                return d.toISOString();
            };

            return [
                {
                    id: 'exp_seed_1',
                    amount: 15.50,
                    date: dateStr(0),
                    category: 'food',
                    description: 'Nasi Lemak Ayam Goreng at Mamak',
                    createdAt: timeStr(0, 2),
                    updatedAt: timeStr(0, 2)
                },
                {
                    id: 'exp_seed_2',
                    amount: 4.20,
                    date: dateStr(1),
                    category: 'transport',
                    description: 'LRT Train Fare to KLCC',
                    createdAt: timeStr(1, 4),
                    updatedAt: timeStr(1, 4)
                },
                {
                    id: 'exp_seed_3',
                    amount: 22.00,
                    date: dateStr(2),
                    category: 'entertainment',
                    description: 'TGV Cinema Movie Ticket',
                    createdAt: timeStr(2, 6),
                    updatedAt: timeStr(2, 6)
                },
                {
                    id: 'exp_seed_4',
                    amount: 55.00,
                    date: dateStr(3),
                    category: 'education',
                    description: 'Reference Book at Popular Bookstore',
                    createdAt: timeStr(3, 1),
                    updatedAt: timeStr(3, 1)
                },
                {
                    id: 'exp_seed_5',
                    amount: 120.00,
                    date: dateStr(4),
                    category: 'shopping',
                    description: 'Grocery Shopping at AEON',
                    createdAt: timeStr(4, 3),
                    updatedAt: timeStr(4, 3)
                },
                {
                    id: 'exp_seed_6',
                    amount: 35.00,
                    date: dateStr(6),
                    category: 'health',
                    description: 'Multivitamins Refill at Watsons',
                    createdAt: timeStr(6, 5),
                    updatedAt: timeStr(6, 5)
                }
            ];
        },

        // Wipe data
        resetData: function() {
            try {
                localStorage.removeItem(STORAGE_KEY_EXPENSES);
                localStorage.removeItem(STORAGE_KEY_BUDGET);
                localStorage.removeItem(STORAGE_KEY_LOGS);
                return true;
            } catch (e) {
                return false;
            }
        }
    };

    window.AppStorage = AppStorage;

})(window);
