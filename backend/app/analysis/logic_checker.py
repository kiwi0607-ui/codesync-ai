
import ast


class LogicChecker:

    def check(self, code: str) -> dict:

        issues = []

        try:
            tree = ast.parse(code)

        except SyntaxError:
            return {
                "success": False,
                "issues": [],
                "message": "Resolve syntax errors first."
            }

        def add_issue(node, rule, severity, message, hint):
            issues.append({
                "rule": rule,
                "type": "LogicalIssue",
                "severity": severity,
                "line": getattr(node, "lineno", 1),
                "column": getattr(node, "col_offset", 0) + 1,
                "message": message,
                "hint": hint
            })

        for node in ast.walk(tree):

            # Rule 1: Division or modulo by zero
            if isinstance(node, ast.BinOp):

                if isinstance(
                    node.op,
                    (ast.Div, ast.FloorDiv, ast.Mod)
                ):

                    if (
                        isinstance(node.right, ast.Constant)
                        and isinstance(
                            node.right.value,
                            (int, float, complex)
                        )
                        and node.right.value == 0
                    ):
                        add_issue(
                            node,
                            "ZERO_DIVISION",
                            "error",
                            "Division or modulo by zero detected.",
                            "Check the divisor before performing "
                            "this operation."
                        )

            # Rule 2: Potential infinite loop
            if isinstance(node, ast.While):

                if (
                    isinstance(node.test, ast.Constant)
                    and node.test.value is True
                ):

                    has_exit = any(
                        isinstance(
                            child,
                            (ast.Break, ast.Return, ast.Raise)
                        )
                        for child in ast.walk(node)
                    )

                    if not has_exit:
                        add_issue(
                            node,
                            "POTENTIAL_INFINITE_LOOP",
                            "warning",
                            "Loop has no obvious exit statement.",
                            "Consider adding an exit condition "
                            "or a break statement."
                        )

            # Rule 3: Mutable default arguments
            if isinstance(
                node,
                (ast.FunctionDef, ast.AsyncFunctionDef)
            ):

                defaults = (
                    node.args.defaults
                    + node.args.kw_defaults
                )

                for default in defaults:

                    if isinstance(
                        default,
                        (ast.List, ast.Dict, ast.Set)
                    ):
                        add_issue(
                            default,
                            "MUTABLE_DEFAULT_ARGUMENT",
                            "warning",
                            "Mutable default argument detected.",
                            "Consider using None as the default "
                            "and initializing the object inside "
                            "the function."
                        )

            # Rule 4: Suspicious self-comparison
            if isinstance(node, ast.Compare):

                if (
                    isinstance(node.left, ast.Name)
                    and len(node.comparators) == 1
                    and isinstance(node.comparators[0], ast.Name)
                    and node.left.id == node.comparators[0].id
                ):
                    add_issue(
                        node,
                        "SELF_COMPARISON",
                        "warning",
                        "Variable is compared with itself.",
                        "Check whether you intended to "
                        "compare two different variables."
                    )

            # Rule 5: Empty exception handler
            if isinstance(node, ast.ExceptHandler):

                if (
                    len(node.body) == 1
                    and isinstance(node.body[0], ast.Pass)
                ):
                    add_issue(
                        node,
                        "EMPTY_EXCEPTION_HANDLER",
                        "warning",
                        "Exception is silently ignored.",
                        "Consider logging or handling "
                        "the exception appropriately."
                    )

            # Rule 6: Duplicate dictionary keys
            if isinstance(node, ast.Dict):

                seen = set()

                for key in node.keys:

                    if isinstance(key, ast.Constant):

                        if key.value in seen:
                            add_issue(
                                key,
                                "DUPLICATE_DICTIONARY_KEY",
                                "warning",
                                "Duplicate dictionary key detected.",
                                "Check whether this key should "
                                "be unique."
                            )

                        seen.add(key.value)

            # Rule 7: Unreachable statements
            for field, value in ast.iter_fields(node):

                if not isinstance(value, list):
                    continue

                terminated = False

                for statement in value:

                    if not isinstance(statement, ast.stmt):
                        continue

                    if terminated:
                        add_issue(
                            statement,
                            "UNREACHABLE_CODE",
                            "warning",
                            "Statement may be unreachable.",
                            "Review the preceding return, raise, "
                            "break, or continue statement."
                        )
                        break

                    if isinstance(
                        statement,
                        (
                            ast.Return,
                            ast.Raise,
                            ast.Break,
                            ast.Continue
                        )
                    ):
                        terminated = True

        issues.sort(
            key=lambda issue: (
                issue["line"],
                issue["column"]
            )
        )

        return {
            "success": True,
            "total_issues": len(issues),
            "errors": sum(
                issue["severity"] == "error"
                for issue in issues
            ),
            "warnings": sum(
                issue["severity"] == "warning"
                for issue in issues
            ),
            "issues": issues
        }
