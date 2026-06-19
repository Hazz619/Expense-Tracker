(function() {
    'use strict';

    // --- State Variables ---
    var currentScreen = 'screen-dashboard';
    var selectedCategory = '';
    var editingExpenseId = null;
    var isDarkMode = false;
    
    // Log filtering state
    var logFilters = {
        activityType: 'all',
        sortOrder: 'desc'
    };

    // Transaction filtering & sorting state
    var txFilters = {
        searchQuery: '',
        category: 'all',
        dateRange: 'all',
        sortBy: 'date',
        sortOrder: 'desc'
    };

    // --- DOM Elements ---
    var elements = {
        // Navigation items
        navItems: document.querySelectorAll('.nav-item'),
        screens: document.querySelectorAll('.app-screen'),
        fabBtn: document.getElementById('fab-add-expense'),
        btnSeeAll: document.getElementById('btn-see-all'),
        themeToggleBtn: document.getElementById('theme-toggle-btn'),
        
        // Dashboard Fields
        dbMonthlySpent: document.getElementById('db-monthly-spent'),
        dbTotalTransactions: document.getElementById('db-total-transactions'),
        dbHighestExpense: document.getElementById('db-highest-expense'),
        dbRecentList: document.getElementById('db-recent-list'),
        dbBudgetBar: document.getElementById('db-budget-bar'),
        dbBudgetStatus: document.getElementById('db-budget-status'),
        dbBudgetPercent: document.getElementById('db-budget-percent'),

        // Settings Screen Fields
        settingLimitBtn: document.getElementById('setting-limit-btn'),
        settingsBudgetLabel: document.getElementById('settings-budget-label'),
        darkThemeSwitch: document.getElementById('dark-theme-switch'),
        settingsExportBtn: document.getElementById('settings-export-btn'),
        settingsImportBtn: document.getElementById('settings-import-btn'),
        importFileInput: document.getElementById('import-file-input'),
        settingsResetBtn: document.getElementById('settings-reset-btn'),
        
        // Expenses Screen Fields
        filterSearch: document.getElementById('filter-search'),
        filterCategory: document.getElementById('filter-category'),
        filterDate: document.getElementById('filter-date'),
        sortDate: document.getElementById('sort-date'),
        sortAmount: document.getElementById('sort-amount'),
        allExpensesList: document.getElementById('all-expenses-list'),
        transactionCountLabel: document.getElementById('transaction-count-label'),
        
        // Logs Screen Fields
        logsListContainer: document.getElementById('logs-list-container'),
        logFilterType: document.getElementById('log-filter-type'),
        logSortOrder: document.getElementById('log-sort-order'),
        btnClearLogs: document.getElementById('btn-clear-logs'),
        
        // Modal Window Inputs
        modalBackdrop: document.getElementById('expense-modal-backdrop'),
        modalTitle: document.getElementById('modal-title'),
        expenseForm: document.getElementById('expense-form'),
        formExpenseId: document.getElementById('form-expense-id'),
        formAmount: document.getElementById('form-amount'),
        categoryChoices: document.querySelectorAll('.category-select-item'),
        formDate: document.getElementById('form-date'),
        formDescription: document.getElementById('form-description'),
        btnCloseModal: document.getElementById('btn-close-modal'),
        btnCancelExpense: document.getElementById('btn-cancel-expense'),
        
        // Form Verification Labels
        errAmount: document.getElementById('error-amount'),
        errCategory: document.getElementById('error-category'),
        errDate: document.getElementById('error-date'),
        errDescription: document.getElementById('error-description'),
        
        // Alert Dialog Overlay
        alertDialogWrapper: document.getElementById('alert-dialog-wrapper'),
        alertIconBox: document.getElementById('alert-icon-box'),
        alertTitle: document.getElementById('alert-title'),
        alertMessage: document.getElementById('alert-message'),
        alertConfirmBtn: document.getElementById('alert-confirm-btn'),
        alertCancelBtn: document.getElementById('alert-cancel-btn')
    };

    // Trigger icon renderings
    function refreshIcons() {
        if (window.lucide) {
            window.lucide.createIcons();
        }
    }

    // Custom confirm dialog logic using Promises
    var confirmCallback = null;
    function showConfirmDialog(options) {
        options = options || {};
        elements.alertTitle.textContent = options.title || 'Are you sure?';
        elements.alertMessage.textContent = options.message || 'This action cannot be undone.';
        
        if (options.isDanger) {
            elements.alertIconBox.className = 'alert-icon';
            elements.alertIconBox.innerHTML = '<i data-lucide="alert-triangle"></i>';
            elements.alertConfirmBtn.className = 'btn btn-danger';
        } else {
            elements.alertIconBox.className = 'alert-icon primary';
            elements.alertIconBox.innerHTML = '<i data-lucide="info"></i>';
            elements.alertConfirmBtn.className = 'btn btn-primary';
        }
        
        elements.alertConfirmBtn.textContent = options.confirmText || 'Confirm';
        elements.alertCancelBtn.textContent = options.cancelText || 'Cancel';
        
        refreshIcons();
        elements.alertDialogWrapper.classList.add('active');
        
        return new Promise(function(resolve) {
            confirmCallback = function(confirmed) {
                elements.alertDialogWrapper.classList.remove('active');
                resolve(confirmed);
            };
        });
    }

    // Theme Management
    function initTheme() {
        var savedTheme = localStorage.getItem('expense_tracker_theme');
        if (savedTheme === 'dark') {
            enableDarkMode(true);
        } else {
            enableDarkMode(false);
        }
    }

    function enableDarkMode(enable) {
        isDarkMode = enable;
        var toggleIcon = elements.themeToggleBtn.querySelector('i');
        if (enable) {
            document.body.setAttribute('data-theme', 'dark');
            localStorage.setItem('expense_tracker_theme', 'dark');
            if (toggleIcon) {
                toggleIcon.setAttribute('data-lucide', 'sun');
            }
            if (elements.darkThemeSwitch) {
                elements.darkThemeSwitch.checked = true;
            }
        } else {
            document.body.removeAttribute('data-theme');
            localStorage.setItem('expense_tracker_theme', 'light');
            if (toggleIcon) {
                toggleIcon.setAttribute('data-lucide', 'moon');
            }
            if (elements.darkThemeSwitch) {
                elements.darkThemeSwitch.checked = false;
            }
        }
        refreshIcons();
        refreshDashboard();
    }

    // Screen navigation router
    function navigateTo(targetScreenId) {
        for (var i = 0; i < elements.screens.length; i++) {
            var screen = elements.screens[i];
            if (screen.id === targetScreenId) {
                screen.classList.add('active');
            } else {
                screen.classList.remove('active');
            }
        }

        for (var j = 0; j < elements.navItems.length; j++) {
            var item = elements.navItems[j];
            if (item.getAttribute('data-target') === targetScreenId) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        }

        currentScreen = targetScreenId;

        if (targetScreenId === 'screen-dashboard') {
            refreshDashboard();
        } else if (targetScreenId === 'screen-expenses') {
            refreshExpensesList();
        } else if (targetScreenId === 'screen-logs') {
            refreshLogsList();
        } else if (targetScreenId === 'screen-settings') {
            refreshSettings();
        }
    }

    // Dashboard calculations
    function refreshDashboard() {
        var expenses = window.AppStorage.getExpenses();
        
        var currentMonthStart = window.dayjs().startOf('month');
        var currentMonthEnd = window.dayjs().endOf('month');
        
        var monthlySpent = 0;
        var totalSpent = 0;
        var highestExpense = 0;
        
        for (var i = 0; i < expenses.length; i++) {
            var exp = expenses[i];
            var expDate = window.dayjs(exp.date);
            
            // Monthly calculation
            var isThisMonth = (expDate.isAfter(currentMonthStart) && expDate.isBefore(currentMonthEnd)) || 
                              expDate.isSame(currentMonthStart, 'day') || 
                              expDate.isSame(currentMonthEnd, 'day');
            if (isThisMonth) {
                monthlySpent += exp.amount;
            }
            
            // Total calculations
            totalSpent += exp.amount;
            
            if (exp.amount > highestExpense) {
                highestExpense = exp.amount;
            }
        }

        // Render label values
        elements.dbMonthlySpent.textContent = 'RM ' + monthlySpent.toFixed(2);
        elements.dbTotalTransactions.textContent = expenses.length;
        elements.dbHighestExpense.textContent = 'RM ' + highestExpense.toFixed(2);

        // Render monthly budget status bar and percentages
        var budgetLimit = window.AppStorage.getBudget();
        var percentSpent = budgetLimit > 0 ? (monthlySpent / budgetLimit) * 100 : 0;

        elements.dbBudgetStatus.textContent = 'Spent RM ' + monthlySpent.toFixed(2) + ' of RM ' + budgetLimit.toFixed(2) + ' limit';
        elements.dbBudgetPercent.textContent = Math.round(percentSpent) + '%';
        elements.dbBudgetBar.style.width = Math.min(percentSpent, 100) + '%';

        if (percentSpent > 100) {
            elements.dbBudgetBar.style.background = 'var(--danger)';
        } else {
            elements.dbBudgetBar.style.background = '#FFFFFF';
        }

        // Render charts
        if (window.AppCharts) {
            window.AppCharts.renderCategoryChart('category-chart-canvas', expenses, isDarkMode);
            window.AppCharts.renderTrendChart('trend-chart-canvas', expenses, isDarkMode);
        }

        // Display recent 3 items using sorting
        var sortedExpenses = [];
        for (var k = 0; k < expenses.length; k++) {
            sortedExpenses.push(expenses[k]);
        }
        sortedExpenses.sort(function(a, b) {
            return new Date(b.date) - new Date(a.date);
        });
        
        var recentExpenses = sortedExpenses.slice(0, 3);
        renderExpenseItems(recentExpenses, elements.dbRecentList, true);
    }

    // Expense Card rendering loops
    var categoryIcons = {
        food: 'utensils',
        transport: 'car',
        entertainment: 'clapperboard',
        education: 'graduation-cap',
        shopping: 'shopping-bag',
        health: 'activity',
        others: 'help-circle'
    };

    function renderExpenseItems(list, container, isRecentOnly) {
        container.innerHTML = '';
        
        if (list.length === 0) {
            container.innerHTML = '<div class="empty-state"><i data-lucide="receipt"></i><h3>No Expenses</h3><p>' + (isRecentOnly ? "Tap '+' to add an expense." : "No records match the filter.") + '</p></div>';
            refreshIcons();
            return;
        }

        for (var i = 0; i < list.length; i++) {
            var exp = list[i];
            var iconName = categoryIcons[exp.category] || 'help-circle';
            var formattedDate = window.dayjs(exp.date).format('MMMM DD, YYYY');
            
            var expItem = document.createElement('div');
            expItem.className = 'expense-item';
            expItem.setAttribute('data-id', exp.id);
            
            expItem.innerHTML = 
                '<div class="expense-item-main">' +
                    '<div class="expense-item-left">' +
                        '<div class="category-badge cat-' + exp.category + '">' +
                            '<i data-lucide="' + iconName + '"></i>' +
                        '</div>' +
                        '<div class="expense-details">' +
                            '<h3>' + escapeHTML(exp.description) + '</h3>' +
                            '<p>' + formattedDate + '</p>' +
                        '</div>' +
                    '</div>' +
                    '<div class="expense-item-right">' +
                        '<span class="expense-amount">-RM ' + exp.amount.toFixed(2) + '</span>' +
                        '<span class="expense-time">' + window.dayjs(exp.createdAt).format('hh:mm A') + '</span>' +
                    '</div>' +
                '</div>';

            if (!isRecentOnly) {
                (function(item, id) {
                    item.addEventListener('click', function(e) {
                        if (e.target.closest('.expense-item-actions')) return;
                        toggleExpenseActions(item, id);
                    });
                })(expItem, exp.id);
            }

            container.appendChild(expItem);
        }

        refreshIcons();
    }

    // Toggle actions drawer
    function toggleExpenseActions(itemElement, expenseId) {
        var existingActions = itemElement.querySelector('.expense-item-actions');
        
        var openActions = document.querySelectorAll('.expense-item-actions');
        for (var i = 0; i < openActions.length; i++) {
            if (openActions[i].parentNode !== itemElement) {
                openActions[i].remove();
            }
        }

        if (existingActions) {
            existingActions.remove();
        } else {
            var actionDiv = document.createElement('div');
            actionDiv.className = 'expense-item-actions';
            actionDiv.innerHTML = 
                '<button class="action-icon-btn edit" title="Edit"><i data-lucide="edit-3"></i></button>' +
                '<button class="action-icon-btn delete" title="Delete"><i data-lucide="trash-2"></i></button>';

            actionDiv.querySelector('.edit').addEventListener('click', function(e) {
                e.stopPropagation();
                openExpenseModal(expenseId);
            });

            actionDiv.querySelector('.delete').addEventListener('click', function(e) {
                e.stopPropagation();
                triggerDeleteExpense(expenseId);
            });

            itemElement.appendChild(actionDiv);
            refreshIcons();
        }
    }

    // Deletion
    function triggerDeleteExpense(expenseId) {
        var exp = window.AppStorage.getExpenseById(expenseId);
        if (!exp) return;

        showConfirmDialog({
            title: 'Delete Expense?',
            message: 'Are you sure you want to delete RM ' + exp.amount.toFixed(2) + ' for "' + exp.description + '"?',
            isDanger: true,
            confirmText: 'Delete'
        }).then(function(confirmed) {
            if (confirmed) {
                window.AppStorage.deleteExpense(expenseId);
                refreshExpensesList();
            }
        });
    }

    // Search and filters parsing
    function refreshExpensesList() {
        var expenses = window.AppStorage.getExpenses();
        var filtered = [];

        var searchQuery = elements.filterSearch.value.trim().toLowerCase();
        var filterCategory = elements.filterCategory.value;
        var filterDateRange = elements.filterDate.value;

        // Loop through and apply filters
        for (var i = 0; i < expenses.length; i++) {
            var exp = expenses[i];
            
            // Text Search
            var matchesSearch = (searchQuery === '' || 
                                 exp.description.toLowerCase().indexOf(searchQuery) !== -1 ||
                                 exp.category.toLowerCase().indexOf(searchQuery) !== -1);
            
            // Category Match
            var matchesCategory = (filterCategory === 'all' || exp.category.toLowerCase() === filterCategory.toLowerCase());
            
            // Date Match
            var matchesDate = true;
            if (filterDateRange !== 'all') {
                var today = window.dayjs().startOf('day');
                var expDate = window.dayjs(exp.date);
                if (filterDateRange === 'today') {
                    matchesDate = expDate.isSame(today, 'day');
                } else if (filterDateRange === 'week') {
                    var weekStart = window.dayjs().startOf('week');
                    matchesDate = expDate.isAfter(weekStart) || expDate.isSame(weekStart, 'day');
                } else if (filterDateRange === 'month') {
                    var monthStart = window.dayjs().startOf('month');
                    matchesDate = expDate.isSame(monthStart, 'month');
                }
            }

            if (matchesSearch && matchesCategory && matchesDate) {
                filtered.push(exp);
            }
        }

        // Sorting
        filtered.sort(function(a, b) {
            var valA, valB;
            if (txFilters.sortBy === 'date') {
                valA = new Date(a.date);
                valB = new Date(b.date);
            } else {
                valA = a.amount;
                valB = b.amount;
            }

            if (txFilters.sortOrder === 'asc') {
                return valA > valB ? 1 : -1;
            } else {
                return valA < valB ? 1 : -1;
            }
        });

        elements.transactionCountLabel.textContent = filtered.length + ' items found';
        renderExpenseItems(filtered, elements.allExpensesList, false);
    }

    // Modal windows
    function openExpenseModal(expenseId) {
        editingExpenseId = expenseId;
        resetFormValidation();

        if (expenseId) {
            elements.modalTitle.textContent = 'Edit Expense';
            var exp = window.AppStorage.getExpenseById(expenseId);
            if (exp) {
                elements.formExpenseId.value = exp.id;
                elements.formAmount.value = exp.amount;
                elements.formDate.value = exp.date;
                elements.formDescription.value = exp.description;
                selectCategoryItem(exp.category);
            }
        } else {
            elements.modalTitle.textContent = 'Add Expense';
            elements.formExpenseId.value = '';
            elements.formAmount.value = '';
            elements.formDate.value = window.dayjs().format('YYYY-MM-DD');
            elements.formDescription.value = '';
            selectCategoryItem('');
        }

        elements.modalBackdrop.classList.add('active');
    }

    function closeExpenseModal() {
        elements.modalBackdrop.classList.remove('active');
        editingExpenseId = null;
    }

    function selectCategoryItem(category) {
        selectedCategory = category.toLowerCase();
        for (var i = 0; i < elements.categoryChoices.length; i++) {
            var item = elements.categoryChoices[i];
            if (item.getAttribute('data-category').toLowerCase() === selectedCategory) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        }
    }

    function resetFormValidation() {
        elements.errAmount.classList.remove('active');
        elements.errCategory.classList.remove('active');
        elements.errDate.classList.remove('active');
        elements.errDescription.classList.remove('active');
        elements.formAmount.classList.remove('error-border');
        elements.formDate.classList.remove('error-border');
        elements.formDescription.classList.remove('error-border');
    }

    // Submit form handler
    function handleFormSubmit(e) {
        e.preventDefault();
        resetFormValidation();

        var data = {
            amount: elements.formAmount.value,
            category: selectedCategory,
            date: elements.formDate.value,
            description: elements.formDescription.value
        };

        var validation = window.AppStorage.validateExpense(data);
        if (!validation.isValid) {
            if (validation.errors.amount) {
                elements.errAmount.textContent = validation.errors.amount;
                elements.errAmount.classList.add('active');
                elements.formAmount.classList.add('error-border');
            }
            if (validation.errors.category) {
                elements.errCategory.textContent = validation.errors.category;
                elements.errCategory.classList.add('active');
            }
            if (validation.errors.date) {
                elements.errDate.textContent = validation.errors.date;
                elements.errDate.classList.add('active');
                elements.formDate.classList.add('error-border');
            }
            if (validation.errors.description) {
                elements.errDescription.textContent = validation.errors.description;
                elements.errDescription.classList.add('active');
                elements.formDescription.classList.add('error-border');
            }
            return;
        }

        var result;
        if (editingExpenseId) {
            result = window.AppStorage.updateExpense(editingExpenseId, data);
        } else {
            result = window.AppStorage.addExpense(data);
        }

        if (result.success) {
            closeExpenseModal();
            if (currentScreen === 'screen-dashboard') {
                refreshDashboard();
            } else if (currentScreen === 'screen-expenses') {
                refreshExpensesList();
            }
        }
    }

    // Render settings details
    function refreshSettings() {
        var budget = window.AppStorage.getBudget();
        elements.settingsBudgetLabel.textContent = 'RM ' + budget.toFixed(2);
        if (elements.darkThemeSwitch) {
            elements.darkThemeSwitch.checked = isDarkMode;
        }
    }

    // Render Logs List
    function refreshLogsList() {
        var logs = window.AppLogs.getFilteredLogs(logFilters);
        elements.logsListContainer.innerHTML = '';

        if (logs.length === 0) {
            elements.logsListContainer.innerHTML = '<div class="empty-state"><i data-lucide="history"></i><h3>No Logs</h3><p>Operation actions will appear here.</p></div>';
            refreshIcons();
            return;
        }

        for (var i = 0; i < logs.length; i++) {
            var log = logs[i];
            var badgeClass = 'log-badge-settings';
            var iconName = 'settings';
            
            if (log.activityType === 'add') {
                badgeClass = 'log-badge-add';
                iconName = 'plus-circle';
            } else if (log.activityType === 'edit') {
                badgeClass = 'log-badge-edit';
                iconName = 'edit-2';
            } else if (log.activityType === 'delete') {
                badgeClass = 'log-badge-delete';
                iconName = 'trash-2';
            }

            var formattedTime = window.dayjs(log.timestamp).format('MMM DD, YYYY • hh:mm A');

            var logDiv = document.createElement('div');
            logDiv.className = 'log-item';
            logDiv.innerHTML = 
                '<div class="log-icon-badge ' + badgeClass + '">' +
                    '<i data-lucide="' + iconName + '"></i>' +
                '</div>' +
                '<div class="log-details">' +
                    '<p>' + escapeHTML(log.description) + '</p>' +
                    '<div class="log-meta">' +
                        '<span class="log-process">' + log.process + '</span>' +
                        '<span>' + formattedTime + '</span>' +
                    '</div>' +
                '</div>';
                
            elements.logsListContainer.appendChild(logDiv);
        }
        
        refreshIcons();
    }

    // Helper escape tags to prevent script injection
    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g, function(tag) {
            var chars = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            };
            return chars[tag] || tag;
        });
    }

    // Bind event listeners
    function registerEvents() {
        for (var i = 0; i < elements.navItems.length; i++) {
            (function(item) {
                item.addEventListener('click', function() {
                    navigateTo(item.getAttribute('data-target'));
                });
            })(elements.navItems[i]);
        }

        elements.fabBtn.addEventListener('click', function() {
            openExpenseModal();
        });

        elements.btnSeeAll.addEventListener('click', function() {
            navigateTo('screen-expenses');
        });

        elements.themeToggleBtn.addEventListener('click', function() {
            enableDarkMode(!isDarkMode);
        });

        elements.btnCloseModal.addEventListener('click', closeExpenseModal);
        elements.btnCancelExpense.addEventListener('click', closeExpenseModal);
        
        for (var j = 0; j < elements.categoryChoices.length; j++) {
            (function(choice) {
                choice.addEventListener('click', function() {
                    selectCategoryItem(choice.getAttribute('data-category'));
                });
            })(elements.categoryChoices[j]);
        }

        elements.expenseForm.addEventListener('submit', handleFormSubmit);

        elements.alertConfirmBtn.addEventListener('click', function() {
            if (confirmCallback) confirmCallback(true);
        });
        
        elements.alertCancelBtn.addEventListener('click', function() {
            if (confirmCallback) confirmCallback(false);
        });

        elements.filterSearch.addEventListener('input', function(e) {
            txFilters.searchQuery = e.target.value;
            refreshExpensesList();
        });
        
        elements.filterCategory.addEventListener('change', function(e) {
            txFilters.category = e.target.value;
            refreshExpensesList();
        });
        
        elements.filterDate.addEventListener('change', function(e) {
            txFilters.dateRange = e.target.value;
            refreshExpensesList();
        });

        elements.sortDate.addEventListener('click', function() {
            txFilters.sortBy = 'date';
            txFilters.sortOrder = elements.sortDate.getAttribute('data-order') === 'desc' ? 'asc' : 'desc';
            
            elements.sortDate.classList.add('active');
            elements.sortAmount.classList.remove('active');
            elements.sortDate.setAttribute('data-order', txFilters.sortOrder);
            
            var arrowIcon = elements.sortDate.querySelector('svg');
            if (arrowIcon) {
                arrowIcon.style.transform = txFilters.sortOrder === 'asc' ? 'rotate(180deg)' : 'rotate(0deg)';
            }
            refreshExpensesList();
        });
        
        elements.sortAmount.addEventListener('click', function() {
            txFilters.sortBy = 'amount';
            txFilters.sortOrder = elements.sortAmount.getAttribute('data-order') === 'desc' ? 'asc' : 'desc';
            
            elements.sortAmount.classList.add('active');
            elements.sortDate.classList.remove('active');
            elements.sortAmount.setAttribute('data-order', txFilters.sortOrder);
            
            elements.sortAmount.innerHTML = 'Amount <i data-lucide="' + (txFilters.sortOrder === 'asc' ? 'arrow-up' : 'arrow-down') + '"></i>';
            refreshIcons();
            refreshExpensesList();
        });

        elements.logFilterType.addEventListener('change', function(e) {
            logFilters.activityType = e.target.value;
            refreshLogsList();
        });
        
        elements.logSortOrder.addEventListener('change', function(e) {
            logFilters.sortOrder = e.target.value;
            refreshLogsList();
        });

        elements.btnClearLogs.addEventListener('click', function() {
            showConfirmDialog({
                title: 'Clear History Logs?',
                message: 'This will delete the history of activities. Expenses will not be deleted.',
                isDanger: true,
                confirmText: 'Clear Logs'
            }).then(function(confirmed) {
                if (confirmed) {
                    window.AppLogs.clearLogs();
                    refreshLogsList();
                }
            });
        });

        // Settings screen event listeners
        elements.settingLimitBtn.addEventListener('click', function() {
            var currentBudget = window.AppStorage.getBudget();
            var result = prompt('Enter monthly budget limit (RM):', currentBudget.toFixed(2));
            if (result !== null) {
                var newBudget = parseFloat(result);
                if (isNaN(newBudget) || newBudget < 0) {
                    alert('Please enter a valid positive number for the budget limit.');
                } else {
                    window.AppStorage.setBudget(newBudget);
                    refreshDashboard();
                    refreshSettings();
                }
            }
        });

        elements.darkThemeSwitch.addEventListener('change', function(e) {
            enableDarkMode(e.target.checked);
        });

        elements.settingsExportBtn.addEventListener('click', function() {
            try {
                var jsonStr = window.AppStorage.exportData();
                var dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(jsonStr);
                var exportFileDefaultName = 'expense_tracker_backup_' + window.dayjs().format('YYYY-MM-DD') + '.json';
                
                var linkElement = document.createElement('a');
                linkElement.setAttribute('href', dataUri);
                linkElement.setAttribute('download', exportFileDefaultName);
                linkElement.click();
            } catch (err) {
                alert('Export failed: ' + err.message);
            }
        });

        elements.settingsImportBtn.addEventListener('click', function() {
            elements.importFileInput.click();
        });

        elements.importFileInput.addEventListener('change', function(e) {
            var file = e.target.files[0];
            if (!file) return;

            var reader = new FileReader();
            reader.onload = function(evt) {
                var content = evt.target.result;
                var importResult = window.AppStorage.importData(content);
                
                if (importResult.success) {
                    alert('Data imported successfully! Loaded ' + importResult.count + ' transactions.');
                    elements.importFileInput.value = '';
                    refreshDashboard();
                    refreshSettings();
                } else {
                    alert('Import Error: ' + importResult.error);
                    elements.importFileInput.value = '';
                }
            };
            reader.readAsText(file);
        });

        elements.settingsResetBtn.addEventListener('click', function() {
            showConfirmDialog({
                title: 'Reset Database?',
                message: 'This will delete ALL expenses, settings and activities. This action CANNOT be undone!',
                isDanger: true,
                confirmText: 'Reset Data'
            }).then(function(confirmed) {
                if (confirmed) {
                    window.AppStorage.resetData();
                    // Keep the theme setting
                    localStorage.setItem('expense_tracker_theme', isDarkMode ? 'dark' : 'light');
                    alert('Database successfully reset!');
                    refreshDashboard();
                    refreshSettings();
                    navigateTo('screen-dashboard');
                }
            });
        });
    }

    // App entrypoint
    function init() {
        initTheme();
        
        // Clean start - no auto-seeding logic
        
        registerEvents();
        refreshIcons();
        navigateTo('screen-dashboard');
    }

    window.addEventListener('DOMContentLoaded', init);

})();
